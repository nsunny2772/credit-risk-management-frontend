import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider, App as AntApp } from "antd";

import { AppRoutes } from "@src/routes";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
});
const App = () => (
  <QueryClientProvider client={client}>
    <ConfigProvider
      theme={{ token: { colorPrimary: "#2855b8", borderRadius: 8 } }}
    >
      <AntApp>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  </QueryClientProvider>
);
export default App;
