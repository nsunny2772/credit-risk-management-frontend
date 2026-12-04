import { Route, Routes } from "react-router-dom";

import { Audit } from "@src/views/Audit";
import { ReviewQueue } from "@src/views/ReviewQueue";
import { Borrower } from "@src/views/Borrower";
import { Policies } from "@src/views/Policies";
import { NotFound } from "@src/views/NotFound";
import { Portfolio } from "@src/views/Portfolio";
import { Workbench } from "@src/shared/components/Workbench";

export const AppRoutes = () => (
  <Routes>
    <Route element={<Workbench />}>
      <Route path="/" element={<Portfolio />} />
      <Route path="/borrowers/:borrowerId" element={<Borrower />} />
      <Route path="/review-queue" element={<ReviewQueue />} />
      <Route path="/audit" element={<Audit />} />
      <Route path="/policies" element={<Policies />} />
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes>
);
