import { Route, Routes } from "react-router-dom";
import { Home } from "@src/views/Home";
import { NotFound } from "@src/views/NotFound";
export const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Home />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);
