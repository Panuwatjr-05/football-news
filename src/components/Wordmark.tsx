/**
 * The BALLDAILY wordmark: one word in two weights, set tight and upper-case.
 * Meant for the black header bar, so it is drawn in white.
 */
export default function Wordmark({ className = "text-[22px]" }: { className?: string }) {
  return (
    <span className={`whitespace-nowrap uppercase leading-none tracking-[-0.03em] text-white ${className}`}>
      <span className="font-black">Ball</span>
      <span className="font-medium text-white/75">Daily</span>
    </span>
  );
}
