export { bind, type BindSchema, type FieldDef, type RangeTuple } from "./bind";
export { DevGrid } from "./grid";
export { Hud } from "./hud";
export { Perf } from "./perf";
export { createRail, type RailAction, type RailHandle, type RailItem, type RailSpec } from "./rail";
export { sample } from "./sampler";
export { download, zip, type ZipEntry } from "./save";
export {
  drafts,
  postBoard,
  readBoardQuery,
  sameShape,
  serializeBoardQuery,
  tuneDraft,
  type BoardValue,
  type BoardValues,
  type QueryBound,
  type QueryBounds,
} from "./shape";
export {
  timeline,
  type TimelineCue,
  type TimelineOpts,
  type TimelineReel,
  type TimelineSegment,
} from "./timeline";
export { attachTooltip, hideTooltip, type TipSide } from "./tooltip";
export {
  copyText,
  createTune,
  DEFAULT_CURVES,
  DEFAULT_FPS,
  tuneAction,
  tuneCurve,
  tuneFrames,
  tunePanel,
  tuneToggle,
  type ActionItem,
  type ActionsControl,
  type BoardRef,
  type CardSpec,
  type ChoiceControl,
  type ChoiceOption,
  type ClockBridge,
  type ColorControl,
  type ControlSpec,
  type CreateTuneOptions,
  type CurveControl,
  type FramesControl,
  type NoteControl,
  type RangeControl,
  type TileItem,
  type TilesControl,
  type ToggleControl,
  type TogglesControl,
  type TuneGroup,
  type TuneHandle,
  type TuneMode,
  type TuneOpts,
  type TuneRow,
  type TuneTheme,
} from "./tune";

import { DevGrid } from "./grid";
import { Hud } from "./hud";
import { Perf } from "./perf";

export function mountDevkit(opts: { columns?: number; hud?: string[] } = {}) {
  DevGrid.init(opts);
  Perf.init();
  Hud.init({ only: opts.hud });
}
