import { Component, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLanyard } from "use-lanyard";
import { site } from "$content/index";
import { sticker } from "../cat-assets";
import { focusRing } from "./data";

/** use-lanyard can throw while its socket is still connecting — never let that take the page down. */
export class PresenceBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <span className="truncate">tending the garden 🌱</span>
    ) : (
      this.props.children
    );
  }
}

const statusStyles: Record<
  string,
  { label: string; dot: string; replies?: string[]; catComes?: boolean }
> = {
  online: {
    label: "Online",
    dot: "bg-green-500",
    replies: [
      "yes, i’m here",
      "hi, you found me",
      "you could just message me",
      "still here, still online",
      "i’m telling the cats you said hi",
      "the cats say hi back",
    ],
  },
  idle: {
    label: "Idle",
    dot: "bg-yellow-500",
    replies: [
      "away, back soon",
      "probably touching grass",
      "clicking won’t bring me back",
      "still away, promise",
      "i left the cats in charge",
      "the cats are not taking messages",
    ],
  },
  dnd: {
    label: "Do not disturb",
    dot: "bg-red-500",
    catComes: true,
    replies: [
      "you’re not supposed to disturb me",
      "the sign was very clear",
      "still disturbed, thanks",
      "okay, now i’m disturbed",
      "i’m telling the cats",
      "cats have been notified",
    ],
  },
  offline: { label: "Offline", dot: "bg-site-muted" },
};

const activityVerbs: Record<number, string> = {
  0: "Playing",
  1: "Streaming",
  2: "Listening to",
  3: "Watching",
  5: "Competing in",
};

/** A status with something to say, which pushes back a little harder each time it gets clicked. */
function StatusEgg({
  label,
  replies,
  doing,
  catComes,
}: {
  label: string;
  replies: string[];
  doing: string;
  catComes?: boolean;
}) {
  const [clicks, setClicks] = useState(0);
  const [replying, setReplying] = useState(false);
  const [catVisit, setCatVisit] = useState(0);

  useEffect(() => {
    if (!replying) return;
    const timer = window.setTimeout(() => setReplying(false), 4000);
    return () => clearTimeout(timer);
  }, [replying, clicks]);

  return (
    <>
      <button
        type="button"
        aria-live="polite"
        onClick={() => {
          const count = clicks + 1;
          setClicks(count);
          setReplying(true);
          if (!catComes) return;
          // Load the cat on the last warning so it never arrives half-drawn.
          if (count === replies.length) new Image().src = sticker(0, 1);
          if (count > replies.length) setCatVisit(count);
        }}
        className={`rounded text-site-foreground hover:text-site-heading ${focusRing}`}
      >
        <span key={clicks} className={replying ? "status-nudge inline-block" : undefined}>
          {replying ? replies[Math.min(clicks, replies.length) - 1] : label}
        </span>
      </button>
      {!replying && doing && ` · ${doing}`}
      {catVisit > 0 &&
        createPortal(
          <img
            key={catVisit}
            className="cat-visit"
            src={sticker(0, 1)}
            alt=""
            width={512}
            height={512}
            draggable={false}
            onAnimationEnd={() => setCatVisit(0)}
          />,
          document.body,
        )}
    </>
  );
}

export function Presence() {
  const data = useLanyard(site.discordId as `${bigint}`);
  const spotify = data?.spotify;
  const activity = data?.activities?.find((item) => item.type !== 4) ?? data?.activities?.[0];
  const status = statusStyles[data?.discord_status ?? "offline"] ?? statusStyles.offline;

  let doing = "";
  if (spotify) doing = `Listening to ${spotify.song} — ${spotify.artist}`;
  else if (activity?.type === 4)
    doing = [activity.emoji?.name, activity.state].filter(Boolean).join(" ");
  else if (activity)
    doing = [`${activityVerbs[activity.type] ?? "Playing"} ${activity.name}`, activity.details]
      .filter(Boolean)
      .join(" — ");

  return (
    <>
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${data ? status.dot : "bg-site-muted"}`}
      />
      <span className="truncate">
        <span className="sr-only">Ashfid is </span>
        {data && status.replies ? (
          <StatusEgg
            key={data.discord_status}
            label={status.label}
            replies={status.replies}
            doing={doing}
            catComes={status.catComes}
          />
        ) : data ? (
          <>
            <span className="text-site-foreground">{status.label}</span>
            {doing && ` · ${doing}`}
          </>
        ) : (
          "Connecting…"
        )}
      </span>
    </>
  );
}
