import { App, createApp } from 'vue'
import { BookAnimation, CameraMode } from './BookAnimation'
import { FeedManager } from './FeedManager'
import { Instrument, InstrumentRepository } from './instruments'
import { L2Book } from './L2Book'

const PREFERRED_DEFAULT_SYMBOLS = ['BTCUSDT', 'BTC-USDT-SWAP', 'XBT/USD', 'BTC']

function pickDefaultSymbol(symbols: string[]): string {
    for (const preferred of PREFERRED_DEFAULT_SYMBOLS) {
        if (symbols.includes(preferred)) {
            return preferred
        }
    }
    return symbols[0]
}

export function createGUI(
    instrumentRepository: InstrumentRepository,
    feedManager: FeedManager,
    animation: BookAnimation,
    book: L2Book,
    initialExchange: string,
    initialSymbol: string
): App {
    const gui = createApp({
        data() {
            return {
                expanded: true,
                exchanges: instrumentRepository.getExchanges(),
                currentExchange: initialExchange,
                symbols: instrumentRepository.getExchangeInstruments(initialExchange).map((ins: Instrument) => ins.symbol),
                currentSymbol: initialSymbol,
                isCumulative: true,
                cameraModes: [CameraMode.Front, CameraMode.XWing, CameraMode.FPS],
                currentCameraMode: CameraMode.Front,
            }
        },

        watch: {
            currentExchange(newExchange: string) {
                this.symbols = instrumentRepository.getExchangeInstruments(newExchange).map((ins: Instrument) => ins.symbol)
                const nextSymbol = pickDefaultSymbol(this.symbols)
                if (this.currentSymbol === nextSymbol) {
                    this.switchFeed(newExchange, nextSymbol)
                } else {
                    this.currentSymbol = nextSymbol
                }
            },
            currentSymbol(newSymbol: string) {
                this.switchFeed(this.currentExchange, newSymbol)
            },
            isCumulative(newCumulative: boolean) {
                animation.setCumulative(newCumulative)
            },
            currentCameraMode(newCameraMode: CameraMode) {
                animation.setCameraMode(newCameraMode)
            },
        },

        methods: {
            switchFeed(exchange: string, symbol: string) {
                const ins = instrumentRepository.getExchangeInstrument(exchange, symbol)
                if (!ins) return
                feedManager.disconnect()
                book.clear()
                animation.reset()
                animation.draw()
                animation.setTickSize(ins.tickSize)
                feedManager.connect(exchange, ins)
            },
            expand() {
                this.expanded = true
            },
            close() {
                this.expanded = false
            },
        },
    })
    return gui
}
