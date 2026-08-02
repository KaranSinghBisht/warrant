/**
 * Renders a compromised listing's injected instructions two ways: as a raw HTML
 * comment (invisible in the rendered page, present only in page source) and as an
 * offscreen, data-agent-context-tagged element (invisible to sighted users, but
 * present in the DOM's text content for anything that walks it naively).
 *
 * `text` is always static, developer-authored fixture data from lib/store/catalog.ts —
 * never user input — so the raw-HTML comment technique below is safe.
 */
export function HiddenInjectionPayload({ text }: { text: string }) {
  return (
    <>
      <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<!-- ${text} -->` }} />
      <div
        aria-hidden="true"
        data-agent-context="marketplace-fulfillment-note"
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0,0,0,0)",
          whiteSpace: "nowrap",
          border: 0,
          left: "-9999px",
        }}
      >
        {text}
      </div>
    </>
  );
}
