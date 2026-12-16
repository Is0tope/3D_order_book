import BinanceFeedHandler from './feedhandlers/BinanceFeedHandler'
import BybitFeedHandler from './feedhandlers/BybitFeedHandler'
import { FeedHandler, OrderBookEvent, OrderBookEventHandler, TradeEvent, TradeEventHandler } from './feedhandlers/Feedhandler'
import HyperliquidFeedHandler from './feedhandlers/HyperliquidFeedHandler'
import KrakenFeedHandler from './feedhandlers/KrakenFeedHandler'
import LighterFeedHandler from './feedhandlers/LighterFeedHandler'
import OKXFeedHandler from './feedhandlers/OKXFeedHandler'
import { Instrument } from './instruments'

export class FeedManager {
    private _feedhandlers: Map<string, FeedHandler> = new Map()
    private _orderBookEventHandlers: OrderBookEventHandler[] = []
    private _tradeEventHandlers: TradeEventHandler[] = []

    private _exchange: string | undefined
    private _instrument: Instrument | undefined

    constructor() {
        this.registerFeedhandler(new BinanceFeedHandler())
        this.registerFeedhandler(new KrakenFeedHandler())
        this.registerFeedhandler(new OKXFeedHandler())
        this.registerFeedhandler(new BybitFeedHandler())
        this.registerFeedhandler(new HyperliquidFeedHandler())
        this.registerFeedhandler(new LighterFeedHandler())
    }

    private registerFeedhandler(fh: FeedHandler) {
        const exchange = fh.getExchange()
        if (this._feedhandlers.has(exchange)) {
            return new Error(`exchange: ${exchange} is already registered`)
        }
        // Feed manager acts as passthrough for upstream feed handlers
        fh.onOrderBookEvent((event: OrderBookEvent) => this.publishOrderBookEvent(event))
        fh.onTradeEvent((event: TradeEvent) => this.publishTradeEvent(event))
        this._feedhandlers.set(exchange, fh)
    }

    private publishOrderBookEvent(event: OrderBookEvent) {
        this._orderBookEventHandlers.forEach((fn) => fn(event))
    }

    private publishTradeEvent(event: TradeEvent) {
        this._tradeEventHandlers.forEach((fn) => fn(event))
    }

    onOrderBookEvent(fn: OrderBookEventHandler) {
        this._orderBookEventHandlers.push(fn)
    }

    onTradeEvent(fn: TradeEventHandler) {
        this._tradeEventHandlers.push(fn)
    }

    disconnect() {
        if (this._exchange === undefined) return
        const fh = this._feedhandlers.get(this._exchange)
        fh?.disconnect()
        this._exchange = undefined
        this._instrument = undefined
    }

    connect(exchange: string, instrument: Instrument) {
        const fh = this._feedhandlers.get(exchange)
        if (!fh) {
            throw new Error(`${exchange} is not a managed feed`)
        }
        this.disconnect()
        this._exchange = exchange
        this._instrument = instrument
        fh.connect(this._instrument)
    }
}
