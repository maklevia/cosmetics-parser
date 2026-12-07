import { useEffect } from "react";
import { useMatches } from "react-router-dom";

const APP_NAME = "Cosmetics Parser";

interface RouteHandle {
  title?: string;
}

export function PageTitle() {
  const matches = useMatches();

  const title = matches
    .map((match) => (match.handle as RouteHandle | undefined)?.title)
    .filter(Boolean)
    .at(-1);

  useEffect(() => {
    document.title = title ? `${title} | ${APP_NAME}` : APP_NAME;
  }, [title]);

  return null;
}
