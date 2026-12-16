import { NoSsr } from "@mui/material";
import { PageTitle } from "@/components/pageTitle";
import LearnLibrary from "@/sections/learn/LibraryPage";

/** Progress lives in IndexedDB and lessons load on demand: client only. */
export default function LearnPage() {
  return (
    <>
      <PageTitle title="Learn" />
      <NoSsr>
        <LearnLibrary />
      </NoSsr>
    </>
  );
}
