// The claims whose words changed after they were checked, { [id]: true }, for what can be
// copied. Only until a refresh.
import { createContext } from 'react';

export const ChangedContext = createContext({});
