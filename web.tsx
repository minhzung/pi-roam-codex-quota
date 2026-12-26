import { defineFacet, idOf, type KindName, type SessionId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { builtInKindOf, type BuiltInModelProvider, type ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { ConversationChoice, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { locatedThing, Popover, useComponent, useHeld, useLocate, useMe, usePopup, useThing, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { ProviderMark } from "@earendil-works/pi-roam/v1/web/providers";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffect, useState } from "react";
import { CodexReading } from "./contract.ts";
import { codexQuota } from "./plugin.ts";
import { countdown, type QuotaWindow } from "./quota.ts";
import styles from "./rail.module.css";

const kinds = [builtInKindOf("openai"), builtInKindOf("openai-codex")];
const workspaceRead = ["info"] as const;
const modelRead = ["model"] as const;
const infoRead = ["info"] as const;
const quotaRead = ["reading"] as const;
const quotaParams = {};

export default defineFacet((_host, self) => {
  self.contribute(CodingRailSections, [{ slot: "body", order: 1000, part: codexQuota.id("badge"), component: RailQuota }]);
});

function RailQuota() {
  const me = useMe();
  const route = useRoute();
  const workspace = me?.kind === "person" && me.owner && (route.kind === "target" || route.kind === "at")
    && route.face.kind !== "settings" ? route.target.workspace : undefined;
  const place = useWorkspace(workspace, workspaceRead);
  if (!workspace || place.kind !== "ready" || place.held.data.info.kind !== SessionWorkspace.name) return null;
  return <SessionQuota key={workspace} session={workspace as SessionId} />;
}

function SessionQuota({ session }: { session: SessionId }) {
  const main = useMainConversation(session);
  const choice = useHeld(ConversationChoice, main.kind === "ready" ? { session, conversation: main.main } : undefined, modelRead);
  const provider = choice.kind === "ready" ? choice.held.data.model?.provider : undefined;
  return provider ? <Provider key={provider} workspace={session} provider={provider} /> : null;
}

function Provider({ workspace, provider }: { workspace: WorkspaceId; provider: ProviderId }) {
  const located = useLocate({ kind: "thing", workspace, thing: provider });
  const row = located.kind === "ready" ? locatedThing(located) : undefined;
  if (!row || row.thing !== provider) return null;
  const kind = kinds.find((value) => value?.name === row.kind);
  if (!kind) return null;
  const thing = idOf(kind, row);
  return thing ? <Account workspace={workspace} kind={kind} thing={thing} /> : null;
}

function Account({ workspace, kind, thing }: {
  workspace: WorkspaceId; kind: BuiltInModelProvider; thing: NonNullable<ReturnType<typeof idOf<BuiltInModelProvider>>>;
}) {
  const held = useThing(kind, workspace, thing, infoRead);
  if (held.kind !== "ready" || held.held.data.info.method !== "oauth") return null;
  return <Badge kind={kind.name} />;
}

function active(window: QuotaWindow | null | undefined, now: number): QuotaWindow | null {
  return window && (window.resetAt === null || window.resetAt > now) ? window : null;
}

const unavailable = <span><span aria-hidden="true">⚠️</span> N/A</span>;

function Badge({ kind }: { kind: KindName }) {
  const Brand = useComponent(ProviderMark);
  const held = useHeld(CodexReading, quotaParams, quotaRead);
  const reading = held.kind === "ready" ? held.held.data.reading : null;
  const popup = usePopup();
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    const tick = () => setClock(Date.now());
    const timer = setInterval(tick, 15_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);
  const now = Math.max(clock, Date.now());
  const short = active(reading?.short, now);
  const weekly = active(reading?.weekly, now);
  const label = short || weekly
    ? `Codex quota: 5-hour ${short ? `${short.left}% remaining` : "unavailable"}; weekly ${weekly ? `${weekly.left}% remaining` : "unavailable"}`
    : "Codex quota unavailable";
  return (
    <Popover.Root popup={popup}>
      <Popover.Trigger
        aria-label={label}
        className={styles.badge}
        data-codex-quota=""
        openOnHover
        delay={220}
        closeDelay={120}
      >
        {Brand ? <Brand kind={kind} size="calc(var(--semantic-dimension-size-medium) * 0.8)" /> : <span>OpenAI</span>}
        {short || weekly ? (
          <>
            <span>5h {short ? `${short.left}%` : unavailable}</span>
            <span aria-hidden="true">·</span>
            <span>7d {weekly ? `${weekly.left}%` : unavailable}</span>
          </>
        ) : unavailable}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={4}>
          <Popover.Popup initialFocus={false}>
            <div className={styles.detail}>
              <Popover.Title>Codex quota remaining</Popover.Title>
              {short || weekly ? (
                <>
                  <div>5h · {short ? `${short.left}% · ${countdown(short.resetAt, now, false)}` : unavailable}</div>
                  <div>Weekly · {weekly ? `${weekly.left}% · ${countdown(weekly.resetAt, now, true)}` : unavailable}</div>
                </>
              ) : <div>Quota unavailable.</div>}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
