export type FlightMode = "alt" | "stab";
export type CameraView = "fpv" | "vlos" | "top-down";
export type ControlKey =
  | "up"
  | "down"
  | "left"
  | "right"
  | "w"
  | "a"
  | "s"
  | "d";
export type SimulationAction = "arm" | "mode" | "wind" | "reset";

export interface Telemetry {
  altitude: number;
  speed: number;
  roll: number;
  pitch: number;
  yaw: number;
  armed: boolean;
  crashed: boolean;
  mode: FlightMode;
  wind: boolean;
  environment: string;
  motors: number[];
  message: string;
}

export interface SimulationSnapshot {
  position: number[];
  velocity: number[];
  rotation: number[][];
  motors: number[];
  armed: boolean;
  crashed: boolean;
  mode: FlightMode;
  wind: boolean;
  time: number;
  message: string;
}
