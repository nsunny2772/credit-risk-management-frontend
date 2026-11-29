import { Result } from "antd";
import { Link } from "react-router-dom";
export const NotFound = () => (
  <Result
    status="404"
    title="Page not found"
    extra={<Link to="/">Back to home</Link>}
  />
);
