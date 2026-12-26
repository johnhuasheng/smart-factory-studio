import type { Rung, Signal } from './types'
// The simulation exchanges sampled process images at scan boundaries. A future native
// backend owns network connections, timeouts, interlocks and explicit hardware arming.
export interface ScanController {
  scan(
    program: Rung[],
    inputs: Readonly<Signal>,
    dt: number,
  ): { signals: Signal; powered: boolean[] }
}
export interface BackendProcessImage {
  sequence: number
  timestampMs: number
  values: Readonly<Signal>
}
export interface ExternalControllerBackend {
  protocol: 'modbus-tcp' | 'opc-ua' | 'siemens-s7'
  readInputs(): Promise<BackendProcessImage>
  writeOutputs(image: BackendProcessImage): Promise<void>
  disconnect(): Promise<void>
}
