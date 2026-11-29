import { Route, Routes } from "react-router-dom";

import { Home } from "@src/views/Home";
import { NotFound } from "@src/views/NotFound";
import { Portfolio } from "@src/views/Portfolio";
import { Workbench } from "@src/shared/components/Workbench";

export const AppRoutes = () => (
  <Routes>
    <Route element={<Workbench />}>
      <Route path="/" element={<Portfolio />} />
      <Route path="/borrowers/:borrowerId" element={<Home />} />
      <Route path="/policies" element={<Home />} />
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes>
);
