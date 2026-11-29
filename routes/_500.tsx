import { Head } from "$fresh/runtime.ts";

export default function Error500() {
  return (
    <>
      <Head>
        <title>Spring popped loose · ButtonSpa</title>
        <meta name="robots" content="noindex" />
      </Head>
      <a
        href="#main-content"
        class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#1e1714] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#fffef7]"
      >
        Skip to content
      </a>
      <main
        id="main-content"
        class="min-h-screen flex items-center justify-center px-5 py-10"
        style={{ background: "#FFFBF6", color: "#1E1714" }}
      >
        <section
          class="w-full max-w-md rounded-3xl border-[3px] border-[#1E1714] p-8 text-center"
          style={{
            background: "#FBF1E4",
            boxShadow: "6px 6px 0px #1E1714",
          }}
        >
          <p
            class="text-xs font-black uppercase tracking-[0.18em] mb-3"
            style={{ color: "#B81D5C" }}
          >
            500 · ButtonSpa
          </p>
          <h1 class="text-3xl sm:text-4xl font-black tracking-tight mb-3">
            Spring popped loose.
          </h1>
          <p
            class="text-base leading-relaxed mb-7"
            style={{ color: "#4A3F3A" }}
          >
            That button bounced a little too hard. Reload or head back to the
            workbench.
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <a
              href="/"
              class="inline-flex items-center justify-center min-h-[48px] px-7 py-3 rounded-full border-[3px] border-[#1E1714] font-black text-base transition-transform hover:-translate-y-0.5 active:translate-y-0"
              style={{
                background: "#FFD966",
                color: "#1E1714",
                boxShadow: "4px 4px 0px #1E1714",
              }}
            >
              Back to ButtonSpa
            </a>
          </div>
        </section>
      </main>
    </>
  );
}
