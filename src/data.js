// Every data file the tool uses, imported through esbuild. Nothing scientific is typed into src/: it all
// arrives here from data/. The rain and trajectory summaries are null until real data are loaded.

import constantsFile from '../data/constants.json';
import configFile from '../data/config.json';
import coolingFile from '../data/cooling.json';
import fateFile from '../data/fate.json';
import stagesFile from '../data/stages.json';
import thermoFile from '../data/thermo.json';
import kineticsFile from '../data/kinetics.json';
import toolFile from '../data/tool.json';
import { _about as referenceAbout, ions_left_out as referenceIons } from '../data/reference.json';
import rainSummary from 'rain-summary';
import trajectorySummary from 'trajectory-summary';

export const constants = constantsFile.constants;
export const config = configFile;
export const cooling = coolingFile;
export const fate = fateFile;
export const stages = stagesFile.stages;
export const summaryStage = stagesFile.summary;
export const thermo = thermoFile;
export const kinetics = kineticsFile;
export const tool = toolFile;
export const reference = { about: referenceAbout, ions: referenceIons };
export const rain = config.features.rain_data ? rainSummary : null;
export const trajectories = config.features.trajectories ? trajectorySummary : null;
// Data a task or sentence may need, and whether it is loaded
export const loaded = { rain_data: !!rain, trajectories: !!trajectories };
export const hasAll = needs => (needs == null ? [] : [].concat(needs)).every(n => loaded[n]);
export const MODES = Object.keys(config.modes);
export const V = key => constants[key].value;
