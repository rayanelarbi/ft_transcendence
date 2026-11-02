import { Link } from "react-router";

type ErrorPageProps = {
  code: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  actionLabel: string;
  actionTo: string;
};

function ErrorPage({
  code,
  title,
  description,
  imageSrc,
  imageAlt,
  actionLabel,
  actionTo,
}: ErrorPageProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-base-100 px-4 py-10 text-base-content">
      <section className="grid w-full max-w-5xl items-center gap-8 rounded-3xl border border-primary/15 bg-base-200 p-6 shadow-2xl md:grid-cols-2 md:p-10">
        <img
          src={imageSrc}
          alt={imageAlt}
          className="mx-auto max-h-[28rem] w-full object-contain"
        />

        <div className="text-center md:text-left">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-primary">
            {code}
          </p>
          <h1 className="mt-3 text-4xl sm:text-5xl">{title}</h1>
          <p className="mt-4 leading-7 text-base-content/65">{description}</p>
          <Link to={actionTo} className="btn btn-primary mt-7">
            {actionLabel}
          </Link>
        </div>
      </section>
    </main>
  );
}

export default ErrorPage;
