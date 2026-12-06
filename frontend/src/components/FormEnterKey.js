"use client";

import { useEffect } from "react";

const nonSubmittingInputTypes = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

export default function FormEnterKey() {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (
        event.key !== "Enter" ||
        event.isComposing ||
        event.shiftKey ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        !(event.target instanceof HTMLInputElement) ||
        nonSubmittingInputTypes.has(event.target.type)
      ) {
        return;
      }

      const form = event.target.closest("form");
      if (form) {
        const explicitSubmitter = form.querySelector('button[type="submit"], input[type="submit"]');
        const submitter = explicitSubmitter
          ? explicitSubmitter.disabled ? null : explicitSubmitter
          : form.querySelector('button:not([type]):not(:disabled)');
        if (!submitter) return;

        event.preventDefault();
        form.requestSubmit(submitter);
        return;
      }

      const formLike = event.target.closest("[data-enter-submit]");
      const submitButton = formLike?.querySelector("[data-enter-submit-button]");
      if (submitButton && !submitButton.disabled) {
        event.preventDefault();
        submitButton.click();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  return null;
}
