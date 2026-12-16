import { OrderBookAction, Side } from '../L2Book'
import { FeedHandler, OrderBookEvent, TradeEvent } from './Feedhandler'

export default class BybitFeedHandler extends FeedHandler {
    constructor() {
        super('Bybit', 'wss://stream.bybit.com/v5/public/linear')
    }

    onOpen(_event: Event): void {
        const symbol = this.getSymbol()
        this.ws().send(JSON.stringify({
            op: 'subscribe',
            args: [
                `orderbook.200.${symbol}`,
                `publicTrade.${symbol}`,
            ],
        }))
        this.startHeartbeat(20_000, JSON.stringify({ op: 'ping' }))
    }

    onMessage(event: MessageEvent): void {
        const msg = JSON.parse(String(event.data))
        if (!msg.topic || !msg.data) return

        if (msg.topic.startsWith('orderbook.')) {
            this.handleOrderBookEvent(msg)
        } else if (msg.topic.startsWith('publicTrade.')) {
            this.handleTradeEvent(msg.data)
        }
    }

    handleOrderBookEvent(msg: any): void {
        const action = msg.type === 'snapshot' ? OrderBookAction.Partial : OrderBookAction.Update
        const event: OrderBookEvent = {
            action,
            bids: (msg.data.b ?? []).map((x: string[]) => [Number.parseFloat(x[0]), Number.parseFloat(x[1])]),
            asks: (msg.data.a ?? []).map((x: string[]) => [Number.parseFloat(x[0]), Number.parseFloat(x[1])]),
        }
        this.publishOrderBookEvent(event)
    }

    handleTradeEvent(data: any[]): void {
        for (const t of data) {
            const trade: TradeEvent = {
                price: Number.parseFloat(t.p),
                size: Number.parseFloat(t.v),
                side: t.S === 'Buy' ? Side.Buy : Side.Sell,
            }
            this.publishTradeEvent(trade)
        }
    }
}
