import { OrderBookAction, Side } from '../L2Book'
import { FeedHandler, OrderBookEvent, TradeEvent } from './Feedhandler'

export default class LighterFeedHandler extends FeedHandler {
    constructor() {
        super('Lighter', 'wss://mainnet.zklighter.elliot.ai/stream?readonly=true')
    }

    onOpen(_event: Event): void {
        const instrument = this.getInstrument()
        if (instrument.marketId === undefined) {
            throw new Error(`Lighter instrument ${instrument.symbol} is missing marketId`)
        }
        this.ws().send(JSON.stringify({
            type: 'subscribe',
            channel: `order_book/${instrument.marketId}`,
        }))
        this.ws().send(JSON.stringify({
            type: 'subscribe',
            channel: `trade/${instrument.marketId}`,
        }))
        this.startHeartbeat(45_000, JSON.stringify({ type: 'ping' }))
    }

    onMessage(event: MessageEvent): void {
        const msg = JSON.parse(String(event.data))
        if (msg.type === 'ping') {
            this.ws().send(JSON.stringify({ type: 'pong' }))
            return
        }

        if (msg.type === 'subscribed/order_book' || msg.type === 'update/order_book') {
            this.handleOrderBookEvent(msg)
        } else if (msg.type === 'update/trade' && Array.isArray(msg.trades)) {
            // Only process live trade updates (ignore initial subscribed/trade history)
            this.handleTradeEvent(msg.trades)
        }
    }

    handleOrderBookEvent(msg: any): void {
        const ob = msg.order_book
        if (!ob) return

        const action = msg.type === 'subscribed/order_book' ? OrderBookAction.Partial : OrderBookAction.Update
        const event: OrderBookEvent = {
            action,
            bids: (ob.bids ?? []).map((x: { price: string; size: string }) => [Number.parseFloat(x.price), Number.parseFloat(x.size)]),
            asks: (ob.asks ?? []).map((x: { price: string; size: string }) => [Number.parseFloat(x.price), Number.parseFloat(x.size)]),
        }
        this.publishOrderBookEvent(event)
    }

    handleTradeEvent(trades: any[]): void {
        for (const t of trades) {
            const trade: TradeEvent = {
                price: Number.parseFloat(t.price),
                size: Number.parseFloat(t.size),
                side: t.is_maker_ask ? Side.Buy : Side.Sell,
            }
            this.publishTradeEvent(trade)
        }
    }
}
