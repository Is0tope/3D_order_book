import { OrderBookAction, Side } from '../L2Book'
import { FeedHandler, OrderBookEvent, TradeEvent } from './Feedhandler'

export default class OKXFeedHandler extends FeedHandler {
    constructor() {
        super('OKX', 'wss://ws.okx.com/ws/v5/public')
    }

    onOpen(_event: Event): void {
        const instId = this.getSymbol()
        this.ws().send(JSON.stringify({
            op: 'subscribe',
            args: [
                { channel: 'books', instId },
                { channel: 'trades', instId },
            ],
        }))
        this.startHeartbeat(20_000, 'ping')
    }

    onMessage(event: MessageEvent): void {
        const raw = String(event.data)
        if (raw === 'pong') return

        const msg = JSON.parse(raw)
        if (!msg.arg || !Array.isArray(msg.data)) return

        if (msg.arg.channel === 'books') {
            this.handleOrderBookEvent(msg)
        } else if (msg.arg.channel === 'trades') {
            this.handleTradeEvent(msg.data)
        }
    }

    handleOrderBookEvent(msg: any): void {
        const action = msg.action === 'snapshot' ? OrderBookAction.Partial : OrderBookAction.Update
        for (const book of msg.data) {
            const event: OrderBookEvent = {
                action,
                bids: (book.bids ?? []).map((x: string[]) => [Number.parseFloat(x[0]), Number.parseFloat(x[1])]),
                asks: (book.asks ?? []).map((x: string[]) => [Number.parseFloat(x[0]), Number.parseFloat(x[1])]),
            }
            this.publishOrderBookEvent(event)
        }
    }

    handleTradeEvent(data: any[]): void {
        for (const t of data) {
            const trade: TradeEvent = {
                price: Number.parseFloat(t.px),
                size: Number.parseFloat(t.sz),
                side: t.side === 'buy' ? Side.Buy : Side.Sell,
            }
            this.publishTradeEvent(trade)
        }
    }
}
