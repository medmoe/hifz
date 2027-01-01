import { useState } from "react";
import { copyLink } from "./carry";
import Dialog from "./Dialog";
import Icon from "./Icon";
import { installOffer, isInstalled, isIPhone } from "./homeScreen";
import { useStore } from "./store";
import { useText } from "./text";

/** Offers to install the app where that is possible. */
export default function Install() {
  const t = useText();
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
          {t.install}
          <small>{t.installHint}</small>
        </span>
        <Icon name="right" />
      </button>
      {open && <IPhoneDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function IPhoneDialog({ onClose }: { onClose: () => void }) {
  const t = useText();
  const [copied, setCopied] = useState<"" | "yes" | "no">("");

  function copy() {
    // Must happen during the tap.
    const link = copyLink(location.origin + location.pathname);
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(link))
      .then(() => setCopied("yes"), () => setCopied("no"));
  }

  return (
    <Dialog title={t.installTitle} onClose={onClose}>
      <ol className="steps">
        <li>
          {t.copyFirst}
          <button className="big" onClick={copy}>
            {t.copy}
          </button>
          <span role="status">
            {copied === "yes" && t.copied}
            {copied === "no" && t.notCopied}
          </span>
        </li>
        <li>
          {t.tapShare(<Icon name="share" />)}
        </li>
        <li>{t.tapPaste}</li>
      </ol>
      <p className="hint">{t.installAfter}</p>
    </Dialog>
  );
}
