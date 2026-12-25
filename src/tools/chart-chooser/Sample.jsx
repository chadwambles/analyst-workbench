import sample from './sample.json';
import ChartChooser from './index.jsx';

// The tool with invented charts in it, for trying things out. It is saved apart
// from the visitor's own charts.
export default function Sample() {
  return <ChartChooser saveAs="chart-chooser-sample" samples={sample} />;
}
