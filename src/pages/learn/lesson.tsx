import { NoSsr } from "@mui/material";
import { PageTitle } from "@/components/pageTitle";
import LessonWorkspace from "@/sections/learn/lesson/LessonWorkspace";

/** The board measures its container and progress lives in IndexedDB: client only. */
export default function LessonPage() {
  return (
    <>
      <PageTitle title="Lesson" />
      <NoSsr>
        <LessonWorkspace />
      </NoSsr>
    </>
  );
}
