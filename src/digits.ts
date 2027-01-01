/** The digits someone typed, as 0-9. Arabic keyboards have digits of their own. */
export const onlyDigits = (typed: string) =>
  typed
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, "");
