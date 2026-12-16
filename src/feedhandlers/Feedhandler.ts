import { Instrument } from '../instruments'
import { OrderBookAction, PriceLevel, Side } from '../L2Book'


export type OrderBookEventHandler = (event: OrderBookEvent) => void
export type TradeEventHandler = (event: TradeEvent) => void

export interface BaseFeedHandler {
    onOrderBookEvent: (fn: OrderBookEventHandler) => void
    onTradeEvent: (fn: TradeEventHandler) => void
    connect: (instrument: Instrument) => void
    disconnect: () => void
}

export interface OrderBookEvent {
    action: OrderBookAction,
    bids: PriceLevel[],
    asks: PriceLevel[]
}

export interface TradeEvent {
    price: number,
    size: number,
    side: Side
}

export class FeedHandler implements BaseFeedHandler {
    private _exchange: string
    private _instrument: Instrument | undefined
    private _ws: WebSocket | undefined
    private _url: string
    private _connected: boolean
    private _heartbeatTimer: ReturnType<typeof setInterval> | undefined
    private _orderBookEventHandlers: OrderBookEventHandler[] = []
    private _tradeEventHandlers: TradeEventHandler[] = []

    constructor(exchange: string, wsUrl: string) {
        this._url = wsUrl
        this._exchange = exchange
        this._connected = false
    }

    protected ws(): WebSocket {
        if (this._ws === undefined) {
            throw new Error('WebSocket must be first initiated using connect()')
        }
        return this._ws
    }

    protected isConnected(): boolean {
        return this._connected
    }

    protected startHeartbeat(intervalMs: number, payload: string | (() => string)) {
        this.stopHeartbeat()
        this._heartbeatTimer = setInterval(() => {
            if (this._ws && this._ws.readyState === WebSocket.OPEN) {
                const msg = typeof payload === 'function' ? payload() : payload
                this._ws.send(msg)
            }
        }, intervalMs)
    }

    protected stopHeartbeat() {
        if (this._heartbeatTimer !== undefined) {
            clearInterval(this._heartbeatTimer)
            this._heartbeatTimer = undefined
        }
    }

    // @override
    onOpen(_event: Event) {
        throw Error('Not yet implemented')
    }

    // @override
    onMessage(_event: MessageEvent) {
        throw Error('Not yet implemented')
    }

    // @override
    onDisconnect() {
        // Optional hook for subclasses
    }

    onOrderBookEvent(fn: OrderBookEventHandler) {
        this._orderBookEventHandlers.push(fn)
    }

    onTradeEvent(fn: TradeEventHandler) {
        this._tradeEventHandlers.push(fn)
    }

    getExchange(): string {
        return this._exchange
    }

    getSymbol(): string {
        return this._instrument?.symbol ?? ''
    }

    getInstrument(): Instrument {
        if (this._instrument === undefined) {
            throw new Error('Instrument must be first initiated using connect()')
        }
        return this._instrument
    }

    connect(instrument: Instrument) {
        this.disconnect()
        console.log(`Connecting to ${this._exchange} WebSocket feed (${instrument.symbol})`)
        const ws = new WebSocket(this._url)
        this._ws = ws
        this._instrument = instrument

        ws.onopen = (event: Event) => {
            if (this._ws !== ws) return
            this._connected = true
            this.onOpen(event)
        }

        ws.onmessage = (e: MessageEvent) => {
            if (this._ws !== ws || !this._connected) return
            this.onMessage(e)
        }

        ws.onclose = () => {
            if (this._ws !== ws) return
            this.stopHeartbeat()
            this._connected = false
        }
    }

    disconnect() {
        this.stopHeartbeat()
        this.onDisconnect()
        if (this._ws !== undefined) {
            console.log(`Closing WebSocket connection to ${this._exchange}`)
            const ws = this._ws
            this._ws = undefined
            ws.onopen = null
            ws.onmessage = null
            ws.onclose = null
            ws.onerror = null
            ws.close()
        }
        this._connected = false
    }

    protected publishOrderBookEvent(event: OrderBookEvent) {
        this._orderBookEventHandlers.forEach((fn) => fn(event))
    }

    protected publishTradeEvent(event: TradeEvent) {
        this._tradeEventHandlers.forEach((fn) => fn(event))
    }
}
