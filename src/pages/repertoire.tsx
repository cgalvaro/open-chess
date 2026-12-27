import { NoSsr } from "@mui/material";
import { PageTitle } from "@/components/pageTitle";
import RepertoirePage from "@/sections/repertoire/RepertoirePage";

/** The board measures its container and the address holds the line, so the page renders on the client only. */
export default function RepertoireRoute() {
  return (
    <>
      <PageTitle title="Repertoire" />
      <NoSsr>
        <RepertoirePage />
      </NoSsr>
    </>
  );
}
