import sample from './sample.json';
import DashboardPlanner from './index.jsx';

// The tool with invented dashboards in it, for trying things out. It is saved apart
// from the visitor's own dashboards.
export default function Sample() {
  return (
    <DashboardPlanner saveAs="dashboard-planner-sample" samples={sample} />
  );
}
