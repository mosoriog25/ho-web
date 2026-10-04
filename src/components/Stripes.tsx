/** Las cuatro barras inclinadas del logo H&O, como pequeño detalle de marca. */
export default function Stripes({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex items-center gap-[3px] ${className}`}>
      {[0, 1, 2, 3].map((i) => (
        <i key={i} className="block h-3.5 w-[3px] -skew-x-[28deg] bg-gold" style={{ opacity: 0.45 + i * 0.18 }} />
      ))}
    </span>
  );
}
