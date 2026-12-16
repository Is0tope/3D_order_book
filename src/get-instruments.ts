/**
 * Use this script to load the latest instruments from the exchanges.
 * We only load spot/perpetual instruments (and not dated futures) so as to
 * keep it up to date. Ideally this should be done dynamically, but due to
 * certain exchanges having CORS rules we snapshot them ahead of time.
 */

import type { Instrument } from './instruments'
import * as fs from 'fs'

type InstrumentFile = { [key: string]: Instrument[] }

function pow10(exp: number): number {
  return Number(Math.pow(10, exp).toPrecision(1))
}

async function getBinance(): Promise<Instrument[]> {
  console.log('Fetching Binance instruments...')
  const response = await fetch('https://api.binance.com/api/v3/exchangeInfo')
  const json: any = await response.json()
  const instruments: Instrument[] = []
  for (const x of json.symbols) {
    if (x.status !== 'TRADING') continue
    const priceFilter = x.filters.find((f: any) => f.filterType === 'PRICE_FILTER')
    const tickSize = parseFloat(priceFilter?.tickSize)
    if (!Number.isFinite(tickSize) || tickSize <= 0) continue
    instruments.push({ symbol: x.symbol, tickSize })
  }
  instruments.sort((a, b) => a.symbol.localeCompare(b.symbol))
  console.log(`Got ${instruments.length}`)
  return instruments
}

async function getKraken(): Promise<Instrument[]> {
  console.log('Fetching Kraken instruments...')
  const response = await fetch('https://api.kraken.com/0/public/AssetPairs')
  const json: any = await response.json()
  const instruments: Instrument[] = []
  for (const x in json.result) {
    if (json.result[x].wsname === undefined) continue
    if (json.result[x].status !== 'online') continue
    const tickSize = parseFloat(json.result[x].tick_size)
    if (!Number.isFinite(tickSize) || tickSize <= 0) continue
    instruments.push({ symbol: json.result[x].wsname, tickSize })
  }
  instruments.sort((a, b) => a.symbol.localeCompare(b.symbol))
  console.log(`Got ${instruments.length}`)
  return instruments
}

async function getOKX(): Promise<Instrument[]> {
  console.log('Fetching OKX perpetual instruments...')
  const response = await fetch('https://www.okx.com/api/v5/public/instruments?instType=SWAP')
  const json: any = await response.json()
  const instruments: Instrument[] = []
  for (const x of json.data ?? []) {
    if (x.state !== 'live') continue
    const tickSize = parseFloat(x.tickSz)
    if (!Number.isFinite(tickSize) || tickSize <= 0) continue
    instruments.push({ symbol: x.instId, tickSize })
  }
  instruments.sort((a, b) => a.symbol.localeCompare(b.symbol))
  console.log(`Got ${instruments.length}`)
  return instruments
}

async function getBybit(): Promise<Instrument[]> {
  console.log('Fetching Bybit linear perpetual instruments...')
  const instruments: Instrument[] = []
  let cursor = ''
  do {
    const url = new URL('https://api.bybit.com/v5/market/instruments-info')
    url.searchParams.set('category', 'linear')
    url.searchParams.set('limit', '1000')
    if (cursor) url.searchParams.set('cursor', cursor)

    const response = await fetch(url)
    const json: any = await response.json()
    for (const x of json.result?.list ?? []) {
      if (x.status !== 'Trading') continue
      if (x.contractType !== 'LinearPerpetual') continue
      const tickSize = parseFloat(x.priceFilter?.tickSize)
      if (!Number.isFinite(tickSize) || tickSize <= 0) continue
      instruments.push({ symbol: x.symbol, tickSize })
    }
    cursor = json.result?.nextPageCursor ?? ''
  } while (cursor)

  instruments.sort((a, b) => a.symbol.localeCompare(b.symbol))
  console.log(`Got ${instruments.length}`)
  return instruments
}

async function getHyperliquid(): Promise<Instrument[]> {
  console.log('Fetching Hyperliquid perpetual instruments...')
  const response = await fetch('https://api.hyperliquid.xyz/info', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'metaAndAssetCtxs' }),
  })
  const [meta, assetCtxs]: [any, any[]] = await response.json()
  const instruments: Instrument[] = []
  for (let i = 0; i < (meta?.universe?.length ?? 0); i++) {
    const asset = meta.universe[i]
    if (asset.isDelisted) continue
    const markPx = parseFloat(assetCtxs?.[i]?.markPx)
    const decTick = pow10(-(6 - asset.szDecimals))
    const tickSize =
      Number.isFinite(markPx) && markPx > 0
        ? Math.max(pow10(Math.floor(Math.log10(markPx)) - 4), decTick)
        : decTick
    if (!Number.isFinite(tickSize) || tickSize <= 0) continue
    instruments.push({ symbol: asset.name, tickSize })
  }
  instruments.sort((a, b) => a.symbol.localeCompare(b.symbol))
  console.log(`Got ${instruments.length}`)
  return instruments
}

async function getLighter(): Promise<Instrument[]> {
  console.log('Fetching Lighter perpetual instruments...')
  const response = await fetch('https://mainnet.zklighter.elliot.ai/api/v1/orderBooks?filter=perp')
  const json: any = await response.json()
  const instruments: Instrument[] = []
  for (const x of json.order_books ?? []) {
    if (x.status !== 'active') continue
    if (x.market_type !== 'perp') continue
    const tickSize = pow10(-x.supported_price_decimals)
    if (!Number.isFinite(tickSize) || tickSize <= 0) continue
    instruments.push({
      symbol: x.symbol,
      tickSize,
      marketId: x.market_id,
    })
  }
  instruments.sort((a, b) => a.symbol.localeCompare(b.symbol))
  console.log(`Got ${instruments.length}`)
  return instruments
}

async function main() {
  const file: InstrumentFile = {}
  file['Binance'] = await getBinance()
  file['Kraken'] = await getKraken()
  file['OKX'] = await getOKX()
  file['Bybit'] = await getBybit()
  file['Hyperliquid'] = await getHyperliquid()
  file['Lighter'] = await getLighter()

  fs.writeFileSync('src/instruments.json', JSON.stringify(file, null, 2))
}

main()
