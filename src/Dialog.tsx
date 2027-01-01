import { useEffect, useRef, type ReactNode } from "react";
import Icon from "./Icon";
import { useText } from "./text";

interface Props {
  title: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}

export default function Dialog({ title, className = "", onClose, children }: Props) {
  const t = useText();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={className}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="dialog-body">
        <header>
          <h2>{title}</h2>
          <button aria-label={t.close} className="round" onClick={() => dialog.current!.close()}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
