import { useState } from "react";
import { copyLink } from "./carry";
import Dialog from "./Dialog";
import Icon from "./Icon";
import { installOffer, isInstalled, isIPhone } from "./homeScreen";
import { useStore } from "./store";

/** Offers to install the app where that is possible. */
export default function Install() {
  const offer = useStore(installOffer);
  const [open, setOpen] = useState(false);
  if (isInstalled() || (!offer && !isIPhone())) return null;

  function install() {
    if (!offer) return setOpen(true);
    installOffer.set(null); // it can be used only once
    void offer.prompt();
  }

  return (
    <>
      <button className="session install" onClick={install}>
        <Icon name="phone" />
        <span>
          Put Hifz on your Home Screen
          <small>It opens like an app, also without a connection</small>
        </span>
        <Icon name="right" />
      </button>
      {open && <IPhoneDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function IPhoneDialog({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState<"" | "yes" | "no">("");

  function copy() {
    // Must happen during the tap.
    const link = copyLink(location.origin + location.pathname);
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(link))
      .then(() => setCopied("yes"), () => setCopied("no"));
  }

  return (
    <Dialog title="On your Home Screen" onClose={onClose}>
      <ol className="steps">
        <li>
          Your progress does not move by itself. Copy it first:
          <button className="big" onClick={copy}>
            Copy my progress
          </button>
          <span role="status">
            {copied === "yes" && "Copied. Do not copy anything else before the last step."}
            {copied === "no" && "Copying did not work. Allow it when asked, then try again."}
          </span>
        </li>
        <li>
          Tap the Share button of the browser <Icon name="share" />, then “Add to Home Screen”.
        </li>
        <li>Open Hifz from your Home Screen and tap “Paste my progress”.</li>
      </ol>
      <p className="hint">From then on use the app on your Home Screen: each keeps its own progress, unless you sign
        in on both.</p>
    </Dialog>
  );
}
