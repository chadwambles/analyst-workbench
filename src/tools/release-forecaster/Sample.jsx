import sample from './sample.json';
import ReleaseForecaster from './index.jsx';

// The tool with invented forecasts in it, for trying things out. It is saved apart
// from the visitor's own forecasts.
export default function Sample() {
  return (
    <ReleaseForecaster saveAs="release-forecaster-sample" samples={sample} />
  );
}
