import { analyticsOrigin, PLAUSIBLE_DOMAIN, PLAUSIBLE_SRC } from "@/lib/analytics";

// Plausible script + a queue so events sent before it loads are not lost. Renders nothing when analytics is off.
export function Analytics() {
  if (!analyticsOrigin()) return null;
  return (
    <>
      <script defer src={PLAUSIBLE_SRC} data-domain={PLAUSIBLE_DOMAIN || undefined} />
      <script
        dangerouslySetInnerHTML={{
          __html: "window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};plausible.init()",
        }}
      />
    </>
  );
}
