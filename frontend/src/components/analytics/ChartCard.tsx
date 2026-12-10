import type { ReactNode } from "react";

type Props = {
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
};

function ChartCard({ title, description, className = "", children }: Props) {
  return (
    <section className={`card border border-primary/15 bg-base-200 ${className}`}>
      <div className="card-body gap-3 p-5 sm:p-6">
        <div>
          <h2 className="card-title text-lg">{title}</h2>
          {description && <p className="text-xs text-base-content/55">{description}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

export default ChartCard;
