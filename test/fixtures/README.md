# test/fixtures

`FORMAT-TEST-not-real-data.tdump` is **made up**. It is not a trajectory of any real air. It only tests
that `tools/trajectories.py` reads the HYSPLIT endpoint layout: one weather-data record (named
`FMTTEST`, which is not a real data set), two backward paths that start at round numbers, four points
each. `tools/check.py` and `test/trajectories.mjs` read it. It is never copied to `data/` and never
shown in the tool.
