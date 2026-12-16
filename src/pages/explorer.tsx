import { NoSsr } from "@mui/material";
import { PageTitle } from "@/components/pageTitle";
import ExplorerPage from "@/sections/explorer/ExplorerPage";

/**
 * The board measures its container and the address bar holds the line, so the
 * workspace renders on the client only.
 */
export default function ExplorerRoute() {
  return (
    <>
      <PageTitle title="Explorer" />
      <NoSsr>
        <ExplorerPage />
      </NoSsr>
    </>
  );
}
