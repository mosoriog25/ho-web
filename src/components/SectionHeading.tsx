export default function SectionHeading({
  eyebrow,
  title,
  text,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  text?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {eyebrow && (
        <p className="flex items-center gap-3 text-sm font-bold uppercase tracking-[0.2em] text-gold-light">
          <span className="h-px w-8 bg-gold" aria-hidden="true" />
          {eyebrow}
        </p>
      )}
      <h2 className="mt-4 font-display text-[2rem] font-bold leading-[1.1] tracking-tight sm:text-4xl lg:text-[2.75rem]">{title}</h2>
      {text && <p className="mt-5 max-w-[34rem] text-lg text-silver sm:text-xl">{text}</p>}
    </div>
  );
}
