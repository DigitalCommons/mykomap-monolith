import { createSelector } from "@reduxjs/toolkit";
import { createAppSlice } from "../../../app/createAppSlice";
import { selectFilterOptions } from "../searchPanel/searchSlice";
import { configLoaded, resolveSubmap } from "../../../app/configSlice";

interface DirectoryState {
  propId: string;
  propOptions: string[];
  panelLoaded: boolean;
}

const initialState: DirectoryState = {
  propId: "",
  propOptions: [],
  panelLoaded: false,
};

export const directorySlice = createAppSlice({
  name: "directory",
  initialState,
  reducers: (create) => ({}),
  extraReducers: (builder) => {
    builder.addCase(configLoaded, (state, action) => {
      const config = action.payload;
      // An active submap can list a different field in the directory
      state.propId =
        resolveSubmap(config)?.directory_panel_field ??
        config.ui.directory_panel_field;
    });
  },
  selectors: {},
});

export const {} = directorySlice.actions;

export const {} = directorySlice.selectors;

export const selectDirectoryOptions = createSelector(
  [selectFilterOptions, (state): string => state.directory.propId],
  (
    filterOptions,
    propId,
  ): {
    id: string;
    options: { value: string; label: string }[];
    value: string;
  } =>
    filterOptions.find((filter) => filter.id === propId) ?? {
      id: "",
      options: [],
      value: "",
    },
);
