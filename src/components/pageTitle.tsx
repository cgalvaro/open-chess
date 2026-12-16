import Head from "next/head";

export const APP_NAME = "Open Chess" as const;

export const formatPageTitle = (title?: string): string =>
  title ? `${title} · ${APP_NAME}` : APP_NAME;

export const PageTitle = ({ title }: { title?: string }) => (
  <Head>
    <title>{formatPageTitle(title)}</title>
  </Head>
);
