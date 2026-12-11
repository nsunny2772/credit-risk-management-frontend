import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Table } from "antd";
import { Link } from "react-router-dom";

import api, { workbenchPreview } from "@src/services/credit-workbench.service";
import { PREVIEW_APPLICATIONS } from "@src/constants/workbench.constants";
import {
  PageHeading,
  RequestState,
  Status,
} from "@src/shared/components/workbenchUi";

const ReviewPage = () => {
  const applications = useQuery({
    queryKey: ["cw", "applications"],
    queryFn: () => api.applications(),
    enabled: !workbenchPreview,
  });
  const rows = workbenchPreview
    ? PREVIEW_APPLICATIONS
    : (applications.data?.applications ?? []);
  return (
    <>
      <PageHeading
        eyebrow="HUMAN REVIEW"
        title="Review & reports"
        description="Open an application to review its preserved assessments, record a human outcome and prepare a report."
      />
      <RequestState
        loading={applications.isFetching}
        error={applications.error}
        retry={() => void applications.refetch()}
      />
      <Card title="Applications to inspect">
        <Table
          rowKey="id"
          dataSource={rows}
          pagination={false}
          locale={{
            emptyText: (
              <Empty description="No applications are available for review" />
            ),
          }}
          columns={[
            { title: "Borrower", dataIndex: "borrowerName" },
            {
              title: "Preparation status",
              render: (_, row) => <Status value={row.status} />,
            },
            {
              title: "",
              render: (_, row) => (
                <Link to={`/applications/${row.id}?tab=review`}>
                  Open review & reports →
                </Link>
              ),
            },
          ]}
        />
        <p className="cw-muted">
          This is the current application page, not a count of open review
          cases. Human outcomes are recorded against individual assessments.
        </p>
      </Card>
    </>
  );
};
export default ReviewPage;
