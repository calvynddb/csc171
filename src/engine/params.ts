import rawParams from '../data/params.json';

export interface ParamEntry<T = number> {
  value: T;
  source: string;
}

export interface SurfaceParam {
  manning_n: ParamEntry;
  IL_mm: ParamEntry;
  CL_mmh: ParamEntry;
}

export interface ParamsRaw {
  g: ParamEntry;
  h_f_threshold_m: ParamEntry;
  alpha: ParamEntry;
  alpha_convergence: ParamEntry;
  dt_cap_s: ParamEntry;
  rain_dt_depth_m: ParamEntry;
  outflow_slope_min: ParamEntry;
  moving_average_window_s: ParamEntry;
  ma_sample_s: ParamEntry;
  frame_interval_s: ParamEntry;
  rain_block_s: ParamEntry;
  storm_duration_s: ParamEntry;
  sim_duration_s: ParamEntry;
  cell_size_m: ParamEntry;
  grid_n: ParamEntry;
  barrier_height_m: ParamEntry;
  drain_capacity_m3s: ParamEntry;
  pond_depth_m: ParamEntry;
  rain_peak_intensity_mmh: ParamEntry;
  rain_depth_mm: ParamEntry;
  design_test_rain_mmh: ParamEntry;
  river_base_m3s: ParamEntry;
  river_peak_m3s: ParamEntry;
  river_peak_time_s: ParamEntry;
  house_value_min: ParamEntry;
  house_value_max: ParamEntry;
  budget_units: ParamEntry;
  storm_depth_mm: ParamEntry;
  storm_peak_mmh: ParamEntry;
  sigma_min_m: ParamEntry;
  sigma_range_m: ParamEntry;
  point_areal_max: ParamEntry;
  challenge_sim_s: ParamEntry;
  damage_curve: {
    depth_m: number[];
    fraction: number[];
    source: string;
  };
  game_house_count: ParamEntry;
  game_house_value: ParamEntry;
  star_thresholds: ParamEntry<number[]>;
  flood_depth_m: ParamEntry;
  costs: {
    barrier: ParamEntry;
    drain: ParamEntry;
    pond: ParamEntry;
  };
  pso_particles: ParamEntry;
  pso_inertia: ParamEntry;
  pso_c1: ParamEntry;
  pso_c2: ParamEntry;
  pso_vmax: ParamEntry;
  surfaces: Record<string, SurfaceParam>;
}

export const RAW = rawParams as ParamsRaw;

export const P = {
  g: RAW.g.value,
  h_f_threshold_m: RAW.h_f_threshold_m.value,
  alpha: RAW.alpha.value,
  alpha_convergence: RAW.alpha_convergence.value,
  dt_cap_s: RAW.dt_cap_s.value,
  rain_dt_depth_m: RAW.rain_dt_depth_m.value,
  outflow_slope_min: RAW.outflow_slope_min.value,
  moving_average_window_s: RAW.moving_average_window_s.value,
  ma_sample_s: RAW.ma_sample_s.value,
  frame_interval_s: RAW.frame_interval_s.value,
  rain_block_s: RAW.rain_block_s.value,
  storm_duration_s: RAW.storm_duration_s.value,
  sim_duration_s: RAW.sim_duration_s.value,
  cell_size_m: RAW.cell_size_m.value,
  grid_n: RAW.grid_n.value,
  barrier_height_m: RAW.barrier_height_m.value,
  drain_capacity_m3s: RAW.drain_capacity_m3s.value,
  pond_depth_m: RAW.pond_depth_m.value,
  storm_depth_mm: RAW.storm_depth_mm.value,
  storm_peak_mmh: RAW.storm_peak_mmh.value,
  sigma_min_m: RAW.sigma_min_m.value,
  sigma_range_m: RAW.sigma_range_m.value,
  point_areal_max: RAW.point_areal_max.value,
  challenge_sim_s: RAW.challenge_sim_s.value,
  game_house_count: RAW.game_house_count.value,
  game_house_value: RAW.game_house_value.value,
  star_thresholds: RAW.star_thresholds.value,
  flood_depth_m: RAW.flood_depth_m.value,
  pso_particles: RAW.pso_particles.value,
  pso_inertia: RAW.pso_inertia.value,
  pso_c1: RAW.pso_c1.value,
  pso_c2: RAW.pso_c2.value,
  pso_vmax: RAW.pso_vmax.value,
};

export const COST = {
  barrier: RAW.costs.barrier.value,
  drain: RAW.costs.drain.value,
  pond: RAW.costs.pond.value,
} as const;

export const CURVE = RAW.damage_curve;
