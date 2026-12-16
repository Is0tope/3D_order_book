import { OrderBookAction, Side } from '../L2Book'
import { FeedHandler, OrderBookEvent, TradeEvent } from './Feedhandler'

export default class HyperliquidFeedHandler extends FeedHandler {
    private _receivedInitialTrades = false

    constructor() {
        super('Hyperliquid', 'wss://api.hyperliquid.xyz/ws')
    }

    onOpen(_event: Event): void {
        this._receivedInitialTrades = false
        const coin = this.getSymbol()
        this.ws().send(JSON.stringify({
            method: 'subscribe',
            subscription: { type: 'l2Book', coin, fast: true },
        }))
        this.ws().send(JSON.stringify({
            method: 'subscribe',
            subscription: { type: 'trades', coin },
        }))
        this.startHeartbeat(30_000, JSON.stringify({ method: 'ping' }))
    }

    onDisconnect(): void {
        this._receivedInitialTrades = false
    }

    onMessage(event: MessageEvent): void {
        const msg = JSON.parse(String(event.data))
        if (msg.channel === 'l2Book' && msg.data) {
            this.handleOrderBookEvent(msg.data)
        } else if (msg.channel === 'trades' && Array.isArray(msg.data)) {
            this.handleTradeEvent(msg.data)
        }
    }

    handleOrderBookEvent(data: any): void {
        const [bids = [], asks = []] = data.levels ?? []
        const event: OrderBookEvent = {
            action: OrderBookAction.Partial,
            bids: bids.map((x: { px: string; sz: string }) => [Number.parseFloat(x.px), Number.parseFloat(x.sz)]),
            asks: asks.map((x: { px: string; sz: string }) => [Number.parseFloat(x.px), Number.parseFloat(x.sz)]),
        }
        this.publishOrderBookEvent(event)
    }

    handleTradeEvent(data: any[]): void {
        // Hyperliquid pushes a historical batch immediately after subscribing to trades
        if (!this._receivedInitialTrades) {
            this._receivedInitialTrades = true
            return
        }
        for (const t of data) {
            const trade: TradeEvent = {
                price: Number.parseFloat(t.px),
                size: Number.parseFloat(t.sz),
                side: t.side === 'B' ? Side.Buy : Side.Sell,
            }
            this.publishTradeEvent(trade)
        }
    }
}
