import { useTitle } from "../lib/hooks";

export default function NotFound({ crashed = false }) {
  useTitle(crashed ? "Something broke" : "Page not found");
  return (
    <div className="page status">
      <h1>{crashed ? "Something broke on this page" : "Nothing is served here"}</h1>
      <p>{crashed ? "Reload the page. If it happens again, start from the home page." : "This address does not exist. The link may be old."}</p>
      <a className="button" href="/">Go to the home page</a>
    </div>
  );
}
