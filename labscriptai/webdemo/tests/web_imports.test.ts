import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SYSTEM_PROMPT } from "../server/src/prompt.ts";

const webSrc = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/src");

describe("web src case collisions", () => {
  it("no two files share a case-insensitive stem (macOS Vite trap)", () => {
    const stems = new Map<string, string[]>();
    for (const name of readdirSync(webSrc)) {
      const stem = name.replace(/\.[^.]+$/, "").toLowerCase();
      const list = stems.get(stem) ?? [];
      list.push(name);
      stems.set(stem, list);
    }
    const clashes = [...stems.values()].filter((list) => list.length > 1);
    assert.deepEqual(clashes, []);
  });
});

describe("AnimationOverlay code-split", () => {
  it("App.tsx lazy-loads AnimationOverlay", () => {
    const src = readFileSync(path.join(webSrc, "App.tsx"), "utf8");
    assert.match(src, /lazy\(\(\) => import\("\.\/AnimationOverlay"\)\)/);
    assert.doesNotMatch(src, /from ["']\.\/AnimationOverlay["']/);
  });

  it("loads the visualization image catalog only on demand", () => {
    const src = readFileSync(path.join(webSrc, "OtDeckReplay.tsx"), "utf8");
    assert.match(src, /import\("@opentrons\/protocol-visualization"\)/);
    assert.doesNotMatch(src, /^import (?!type )[^\n]* from "@opentrons\/protocol-visualization"/m);
  });

  it("App Suspense fallback uses OverlayChrome Close and backdrop", () => {
    const src = readFileSync(path.join(webSrc, "App.tsx"), "utf8");
    assert.match(src, /from ["']\.\/OverlayChrome["']/);
    assert.match(src, /<OverlayChrome onClose=\{[^}]+\}>/);
    assert.match(src, /Opening…/);
    const chrome = readFileSync(path.join(webSrc, "OverlayChrome.tsx"), "utf8");
    assert.match(chrome, /overlay-backdrop/);
    assert.match(chrome, /Close/);
    assert.doesNotMatch(chrome, /ProtocolOperationAnimator/);
  });

  it("demo start form does not link smoke pages", () => {
    const app = readFileSync(path.join(webSrc, "App.tsx"), "utf8");
    const start = readFileSync(path.join(webSrc, "StartForm.tsx"), "utf8");
    assert.doesNotMatch(
      app,
      /overlay-smoke|start-smoke|stage-wait-smoke|watch-stage-smoke|overlaySmoke|startSmoke|stageWaitSmoke|watchStageSmoke/
    );
    assert.doesNotMatch(
      start,
      /overlay-smoke|start-smoke|stage-wait-smoke|watch-stage-smoke|overlaySmoke|startSmoke|stageWaitSmoke|watchStageSmoke/
    );
  });

  it("scientist-facing copy names five robots and prompt supports emit_plan", () => {
    const files = ["App.tsx", "StartForm.tsx", "ChatPane.tsx", "startExamples.ts", "pipelineLogic.ts", "RightStage.tsx"];
    const blob = files.map((name) => readFileSync(path.join(webSrc, name), "utf8")).join("\n");
    assert.match(blob, /OT-2/);
    assert.match(blob, /Flex/);
    assert.match(blob, /Hamilton STAR/);
    assert.match(blob, /Hamilton Vantage/);
    assert.match(blob, /Tecan/);
    const prompt = readFileSync(path.resolve(webSrc, "../../server/src/prompt.ts"), "utf8");
    assert.doesNotMatch(SYSTEM_PROMPT, /Which robot/);
    assert.match(SYSTEM_PROMPT, /Never ask which machine/);
    assert.match(SYSTEM_PROMPT, /Hamilton/);
    assert.match(prompt, /emit_plan/);
    assert.match(prompt, /generate_code \(8010 Python\)/);
    assert.match(prompt, /Never change volumes, wells, counts/);
    assert.match(prompt, /Do not skip generate_code/);
    assert.doesNotMatch(prompt, /Plan IR/);
    assert.doesNotMatch(SYSTEM_PROMPT, /Confirm assumed_deck=true/);
    assert.match(SYSTEM_PROMPT, /Confirm the standard deck in one sentence/);
    assert.doesNotMatch(blob, /Robot is asked in chat/);
    assert.match(blob, /DEVICE_CARDS/);
  });

  it("artifacts helpers and Artifacts panel exist", () => {
    const artifacts = readFileSync(path.join(webSrc, "artifacts.ts"), "utf8");
    assert.match(artifacts, /export function planStepLine/);
    assert.match(artifacts, /export function downloadable/);
    assert.match(artifacts, /export function downloadText/);
    assert.match(artifacts, /"gwl"/);
    assert.match(artifacts, /"plr"/);
    assert.match(artifacts, /Fluent worklist/);
    assert.match(artifacts, /Robot script/);
    const panel = readFileSync(path.join(webSrc, "ExportsPanel.tsx"), "utf8");
    assert.match(panel, /from ["']\.\/artifacts["']/);
    assert.match(panel, /DOWNLOAD_LABELS/);
    assert.match(panel, /export-hint/);
    const app = readFileSync(path.join(webSrc, "App.tsx"), "utf8");
    const artifactsPane = readFileSync(path.join(webSrc, "ArtifactsPane.tsx"), "utf8");
    const stagePane = readFileSync(path.join(webSrc, "StagePane.tsx"), "utf8");
    assert.match(artifactsPane, /from ["']\.\/ExportsPanel["']/);
    assert.match(artifactsPane, /<ExportsPanel session=\{session\} filesOnly \/>/);
    assert.doesNotMatch(artifactsPane, /ProtocolSummaryCard/);
    assert.ok(artifactsPane.indexOf("<ExportsPanel") < artifactsPane.indexOf("activity-head"));
    const replay = readFileSync(path.join(webSrc, "DemoReplay.tsx"), "utf8");
    assert.match(replay, /Demo steps/);
    assert.ok(replay.indexOf("<ProtocolSummaryCard") < replay.indexOf("demo-replay-steps"));
    const css = readFileSync(path.join(webSrc, "styles.css"), "utf8");
    const stepsRule = css.match(/\.demo-replay-steps \{[^}]+\}/)?.[0] ?? "";
    assert.match(stepsRule, /overflow:\s*auto/);
    assert.match(stepsRule, /min-height:\s*8rem/);
    assert.match(css, /\.demo-replay \{[^}]*height:\s*100%/);
    assert.match(readFileSync(path.join(webSrc, "ExportsPanel.tsx"), "utf8"), /t\("Download"\)/);
    assert.match(stagePane, /from ["']\.\/IssuesPanel["']/);
    assert.match(stagePane, /Transfer steps/);
    assert.ok(
      stagePane.indexOf("Transfer steps") < stagePane.indexOf("<IssuesPanel"),
      "step list must sit above lab-check JSON"
    );
    assert.match(app, /from ["']\.\/RightStage["']/);
    assert.match(readFileSync(path.join(webSrc, "RightStage.tsx"), "utf8"), /session\?\.id/);
    assert.doesNotMatch(app, /from ["']\.\/AnimationOverlay["']/);
    assert.match(app, /sessionCanWatch/);
    assert.match(app, /robotSupportsWatch\(robotRef\.current\)/);
    assert.match(app, /disabled=\{busy\}/);
    assert.match(app, /setOverlay\(false\)/);
    assert.match(app, /fetchHealth/);
    assert.match(app, /Preview service down/);
    assert.match(readFileSync(path.join(webSrc, "StagePane.tsx"), "utf8"), /watchUnavailableCopy/);
    assert.match(readFileSync(path.join(webSrc, "StagePane.tsx"), "utf8"), /vantage-sketch/);
    assert.match(readFileSync(path.join(webSrc, "PlrDeckReplay.tsx"), "utf8"), /Preview service down/);
    assert.doesNotMatch(readFileSync(path.join(webSrc, "StagePane.tsx"), "utf8"), /DeckPlay|WatchPlayer|Run preview/);
    assert.match(readFileSync(path.join(webSrc, "ChatPane.tsx"), "utf8"), /sanitizeAssistantText/);
    assert.match(readFileSync(path.join(webSrc, "ChatPane.tsx"), "utf8"), /busy && msg\.role === "assistant"/);
    assert.match(readFileSync(path.join(webSrc, "RightStage.tsx"), "utf8"), /tabCount/);
    assert.match(readFileSync(path.join(webSrc, "stageTabs.ts"), "utf8"), /export function tabCount/);
    assert.match(readFileSync(path.join(webSrc, "ChatPane.tsx"), "utf8"), /react-markdown/);
    assert.match(readFileSync(path.join(webSrc, "ChatPane.tsx"), "utf8"), /MarkdownBody/);
    const issues = readFileSync(path.join(webSrc, "IssuesPanel.tsx"), "utf8");
    assert.match(issues, /statusWord/);
    assert.match(issues, /status-word/);
  });

  it("stage-wait body uses overflow-safe vertical alignment so the deck title stays visible", () => {
    const css = readFileSync(path.join(webSrc, "styles.css"), "utf8");
    const waitBody = css.match(/\.stage-body:has\(\.stage-wait\)\s*\{[^}]+\}/)?.[0] ?? "";
    assert.match(waitBody, /flex-direction:\s*column/);
    assert.match(waitBody, /justify-content:\s*safe center/);
    assert.match(waitBody, /overflow:\s*auto/);
    assert.doesNotMatch(waitBody, /align-items:\s*center\s*;[\s\S]*justify-content:\s*center/);
    const waitPane = css.match(/\.stage-wait\s*\{[^}]+\}/)?.[0] ?? "";
    assert.match(waitPane, /flex-shrink:\s*0/);
    const webRoot = path.resolve(webSrc, "..");
    assert.match(readFileSync(path.join(webRoot, "stage-wait-smoke.html"), "utf8"), /stageWaitSmoke\.tsx/);
    assert.match(readFileSync(path.join(webSrc, "stageWaitSmoke.tsx"), "utf8"), /data-smoke="stage-wait"/);
    assert.match(readFileSync(path.join(webSrc, "stageWaitSmoke.tsx"), "utf8"), /canWatch=\{false\}/);
  });

  it("phone stack keeps start form, Stage wait, and Watch on one column", () => {
    const css = readFileSync(path.join(webSrc, "styles.css"), "utf8");
    const app = readFileSync(path.join(webSrc, "App.tsx"), "utf8");
    const start = css.indexOf("@media (max-width: 860px)");
    const next = css.indexOf("@media (max-width: 400px)");
    const phone = start >= 0 ? css.slice(start, next > start ? next : undefined) : "";
    assert.match(app, /session \? "session-mode" : "start-mode"/);
    assert.match(app, /canWatch \? "watch-ready" : ""/);
    assert.match(phone, /\.workspace\.start-mode \.stage-column \{ display:\s*none/);
    assert.match(phone, /flex-direction:\s*column/);
    assert.match(phone, /\.demo-replay \{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    assert.match(phone, /\.demo-replay-side \{[\s\S]*grid-row:\s*3/);
    assert.match(phone, /\.stage-pane\.has-deck \.ot-deck-embed[\s\S]*min-height:\s*0/);
    assert.match(phone, /\.overlay-card \{[\s\S]*min-height:\s*0/);
    assert.match(phone, /\.lang-switch \{ grid-area:\s*lang/);
    const phoneFit = css.slice(css.lastIndexOf("@media (max-width: 860px)"));
    assert.match(phoneFit, /aspect-ratio:\s*855\s*\/\s*582/);
    assert.match(phoneFit, /deckview-module__body_container[\s\S]*min-width:\s*0/);
    assert.match(phoneFit, /deckview-module__deck_svg_wrapper[\s\S]*min-width:\s*0/);
    assert.match(phoneFit, /\.demo-replay-side \.protocol-summary \{[\s\S]*order:\s*1[\s\S]*max-height:\s*none/);
    assert.match(phoneFit, /\.demo-replay-steps \{[\s\S]*order:\s*2[\s\S]*max-height:\s*none/);
    assert.match(phoneFit, /deckview-module__deck_svg_wrapper[\s\S]*position:\s*relative/);
    assert.match(phoneFit, /overflow-anchor:\s*none/);
    assert.match(phoneFit, /touch-action:\s*none/);
    assert.match(css, /\.demo-replay \{[^}]*height:\s*100%/);
    const replay = readFileSync(path.join(webSrc, "DemoReplay.tsx"), "utf8");
    const phoneGuard = replay.indexOf("PHONE_LAYOUT_QUERY");
    const scrollCall = replay.indexOf("scrollIntoView");
    assert.ok(phoneGuard >= 0 && scrollCall > phoneGuard);
    assert.match(readFileSync(path.join(webSrc, "OtDeckReplay.tsx"), "utf8"), /syncPhoneDeckSvg/);
    assert.match(readFileSync(path.join(webSrc, "deckSvgFit.ts"), "utf8"), /foreignObject/);
    const webRoot = path.resolve(webSrc, "..");
    assert.match(readFileSync(path.join(webRoot, "watch-stage-smoke.html"), "utf8"), /watchStageSmoke\.tsx/);
    assert.match(readFileSync(path.join(webSrc, "watchStageSmoke.tsx"), "utf8"), /data-smoke="watch-stage"/);
    assert.match(readFileSync(path.join(webSrc, "watchStageSmoke.tsx"), "utf8"), /watch-ready/);
    assert.match(readFileSync(path.join(webSrc, "startSmoke.tsx"), "utf8"), /LanguageSwitch/);
    assert.match(readFileSync(path.join(webSrc, "stageWaitSmoke.tsx"), "utf8"), /LanguageSwitch/);
  });

  it("pins protocol-visualization and overlay-smoke still seeks the TimelineScrubber track", () => {
    const webRoot = path.resolve(webSrc, "..");
    const demoRoot = path.resolve(webSrc, "../..");
    const pkg = JSON.parse(readFileSync(path.join(demoRoot, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    assert.equal(pkg.dependencies?.["@opentrons/protocol-visualization"], "0.3.18-alpha.0");
    const vizPkg = JSON.parse(
      readFileSync(path.join(demoRoot, "node_modules/@opentrons/protocol-visualization/package.json"), "utf8")
    ) as { version?: string };
    assert.equal(vizPkg.version, "0.3.18-alpha.0");
    const componentsCss = readFileSync(
      path.join(demoRoot, "node_modules/@opentrons/components/lib/style.css"),
      "utf8"
    );
    assert.match(componentsCss, /track_container/);
    const sync = readFileSync(path.join(webSrc, "otPlaybackSync.ts"), "utf8");
    assert.match(sync, /setSelectedCommand/);
    assert.match(sync, /seekVisualizerPlayback/);
    assert.match(sync, /\[class\*=["']track_container["']\]/);
    const smoke = readFileSync(path.join(webSrc, "overlaySmoke.tsx"), "utf8");
    assert.match(smoke, /AnimationOverlay/);
    assert.match(smoke, /simpleAnalysis/);
    assert.match(readFileSync(path.join(webSrc, "DemoReplay.tsx"), "utf8"), /seekVisualizerPlayback/);
    assert.match(readFileSync(path.join(webRoot, "overlay-smoke.html"), "utf8"), /overlaySmoke\.tsx/);
  });

  it("overlay smoke uses simpleAnalysisFile and AnimatorGuard exposes errors", () => {
    const smoke = readFileSync(path.join(webSrc, "overlaySmoke.tsx"), "utf8");
    assert.match(smoke, /simpleAnalysisFile\.json/);
    assert.doesNotMatch(smoke, /mockRobotSideAnalysis/);
    const overlay = readFileSync(path.join(webSrc, "AnimationOverlay.tsx"), "utf8");
    const replay = readFileSync(path.join(webSrc, "OtDeckReplay.tsx"), "utf8");
    assert.match(replay, /data-animator-error=\{this\.state\.error\}/);
    assert.match(replay, /ProtocolVisualization/);
    assert.match(replay, /appType/);
    assert.match(overlay, /OtDeckReplay/);
    assert.doesNotMatch(overlay, /WatchPlayer/);
    assert.doesNotMatch(overlay, /ProtocolOperationAnimator/);
  });

  it("vite uses npm Opentrons viz and optional GitHub hang, not a vendored slim", () => {
    const vite = readFileSync(path.resolve(webSrc, "../vite.config.ts"), "utf8");
    assert.match(vite, /function cloudOrStub/);
    assert.match(vite, /stubRoot/);
    assert.match(vite, /LABSCRIPTAI_VISUALIZER_ROOT/);
    assert.match(vite, /@opentrons\/protocol-visualization/);
    assert.doesNotMatch(vite, /slimRoot, "components\/src\/index.ts"/);
    assert.match(readFileSync(path.join(webSrc, "stubs/normalize-analysis.ts"), "utf8"), /normalizeAnalysisOutput/);
    assert.match(readFileSync(path.join(webSrc, "stubs/animator.tsx"), "utf8"), /8010 analyze/);
    const webFiles = readdirSync(webSrc);
    assert.equal(webFiles.includes("DeckPlay.tsx"), false);
    assert.equal(webFiles.includes("WatchPlayer.tsx"), false);
    assert.equal(webFiles.includes("playBeats.ts"), false);
    assert.match(readFileSync(path.join(webSrc, "StagePane.tsx"), "utf8"), /OtDeckReplay/);
    assert.match(readFileSync(path.join(webSrc, "StagePane.tsx"), "utf8"), /PlrDeckReplay/);
    assert.match(readFileSync(path.join(webSrc, "StagePane.tsx"), "utf8"), /appType="desktop"/);
    assert.match(readFileSync(path.join(webSrc, "PlrDeckReplay.tsx"), "utf8"), /\/api\/plr\/visualizer\/start/);
    assert.match(readFileSync(path.join(webSrc, "PlrDeckReplay.tsx"), "utf8"), /plr-progress/);
    assert.match(readFileSync(path.join(webSrc, "PlrDeckReplay.tsx"), "utf8"), /\/api\/plr\/visualizer\/status/);
    const css = readFileSync(path.join(webSrc, "styles.css"), "utf8");
    assert.match(css, /playbackcontrols-module__container/);
    assert.match(css, /replay-progress/);
    assert.match(css, /--chat-pct:\s*38%/);
    assert.match(css, /--history-collapsed:\s*32px/);
    assert.match(css, /--history-open:\s*220px/);
    assert.match(css, /\.split-seam/);
    assert.match(css, /\.history-rail/);
    assert.match(css, /\.vantage-sketch/);
    assert.match(css, /\.vantage-railbed/);
    assert.match(css, /\.activity-pane[\s\S]*font-family:\s*var\(--mono\)/);
    assert.match(css, /\.activity-list \.activity-row:nth-child\(even\)/);
    assert.match(css, /\.activity-row[\s\S]*padding:\s*8px 16px/);
    assert.match(css, /\.activity-file[\s\S]*font-family:\s*var\(--mono\)/);
    assert.doesNotMatch(css, /@keyframes bubble-in/);
    assert.match(css, /deck_labels_column/);
    assert.match(css, /display:\s*none\s*!important/);
    assert.doesNotMatch(css, /flex-direction:\s*column-reverse/);
    assert.match(css, /\.flex-deck-ticks/);
    assert.match(css, /robot_coords_foreign_object_container/);
    assert.match(css, /transform:\s*scaleY\(-1\)/);
    assert.doesNotMatch(css, /robotcoordinatespace-module__svg/);
    const app = readFileSync(path.join(webSrc, "App.tsx"), "utf8");
    assert.match(app, /split-seam/);
    assert.match(app, /HistoryRail/);
    assert.match(readFileSync(path.join(webSrc, "TrajectoryPane.tsx"), "utf8"), /activity-stream/);
    const otDeck = readFileSync(path.join(webSrc, "OtDeckReplay.tsx"), "utf8");
    assert.match(otDeck, /is-flex/);
    assert.match(otDeck, /FlexReplayTicks/);
    assert.match(otDeck, /@opentrons\/components\/styles\/global/);
    assert.doesNotMatch(otDeck, /@opentrons\/components\/styles["']/);
    assert.match(readFileSync(path.join(webSrc, "FlexReplayTicks.tsx"), "utf8"), /flex-replay-ticks/);
    assert.match(readFileSync(path.join(webSrc, "DemoReplay.tsx"), "utf8"), /demo-progress-range/);
    assert.match(readFileSync(path.join(webSrc, "DemoReplay.tsx"), "utf8"), /seekVisualizerPlayback/);
    assert.match(readFileSync(path.join(webSrc, "replaySteps.ts"), "utf8"), /isVisualizerPlayCommand/);
    assert.match(readFileSync(path.join(webSrc, "DemoReplay.tsx"), "utf8"), /Previous steps stay listed/);
    assert.match(readFileSync(path.join(webSrc, "SummaryCard.tsx"), "utf8"), /Protocol summary/);
    assert.match(readFileSync(path.join(webSrc, "LanguageSwitch.tsx"), "utf8"), /lang-zh/);
    assert.match(css, /\.demo-replay/);
    assert.match(css, /\.lang-switch/);
  });
});
