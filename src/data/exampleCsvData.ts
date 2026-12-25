// 本文件由 scripts/convertCsv.mjs 自动从根目录 example.csv 解析生成
// 原始表头: "时间戳","MeanNN","SDNN","RMSSD","心率"
// 原始数据行数: 181 行（00:00:00 至 00:03:00）

import type { SignalPoint } from '../types/health';

export const EXAMPLE_CSV_META = {
  fileName: 'example.csv',
  totalRows: 181,
  hasRespiratoryChannel: false,
  note: '小鹏汽车实测 3 分钟车端 rPPG 原始生理数据，不含独立呼吸率通道',
} as const;

export const EXAMPLE_CSV_RAW_SIGNALS: SignalPoint[] = [
  {
    "sec": 0,
    "timestamp": "00:00:00",
    "hr": null,
    "rr": null,
    "meanNN": null,
    "sdnn": null,
    "rmssd": null
  },
  {
    "sec": 1,
    "timestamp": "00:00:01",
    "hr": null,
    "rr": null,
    "meanNN": null,
    "sdnn": null,
    "rmssd": null
  },
  {
    "sec": 2,
    "timestamp": "00:00:02",
    "hr": null,
    "rr": null,
    "meanNN": null,
    "sdnn": null,
    "rmssd": null
  },
  {
    "sec": 3,
    "timestamp": "00:00:03",
    "hr": null,
    "rr": null,
    "meanNN": 867.607301,
    "sdnn": null,
    "rmssd": null
  },
  {
    "sec": 4,
    "timestamp": "00:00:04",
    "hr": null,
    "rr": null,
    "meanNN": 843.046009,
    "sdnn": 34.734912,
    "rmssd": 49.122584
  },
  {
    "sec": 5,
    "timestamp": "00:00:05",
    "hr": null,
    "rr": null,
    "meanNN": 868.771603,
    "sdnn": 50.879029,
    "rmssd": 79.886369
  },
  {
    "sec": 6,
    "timestamp": "00:00:06",
    "hr": null,
    "rr": null,
    "meanNN": 874.18136,
    "sdnn": 42.928378,
    "rmssd": 67.459688
  },
  {
    "sec": 7,
    "timestamp": "00:00:07",
    "hr": null,
    "rr": null,
    "meanNN": 885.278149,
    "sdnn": 44.697068,
    "rmssd": 67.459688
  },
  {
    "sec": 8,
    "timestamp": "00:00:08",
    "hr": null,
    "rr": null,
    "meanNN": 864.60038,
    "sdnn": 64.526608,
    "rmssd": 102.505003
  },
  {
    "sec": 9,
    "timestamp": "00:00:09",
    "hr": null,
    "rr": null,
    "meanNN": 860.279023,
    "sdnn": 60.003791,
    "rmssd": 97.343173
  },
  {
    "sec": 10,
    "timestamp": "00:00:10",
    "hr": 72.180176,
    "rr": null,
    "meanNN": 856.099092,
    "sdnn": 59.663248,
    "rmssd": 94.445656
  },
  {
    "sec": 11,
    "timestamp": "00:00:11",
    "hr": 72.949219,
    "rr": null,
    "meanNN": 866.10541,
    "sdnn": 64.540256,
    "rmssd": 90.731277
  },
  {
    "sec": 12,
    "timestamp": "00:00:12",
    "hr": 73.059082,
    "rr": null,
    "meanNN": 858.187005,
    "sdnn": 66.622915,
    "rmssd": 103.945895
  },
  {
    "sec": 13,
    "timestamp": "00:00:13",
    "hr": 71.960449,
    "rr": null,
    "meanNN": 858.187005,
    "sdnn": 66.622915,
    "rmssd": 103.945895
  },
  {
    "sec": 14,
    "timestamp": "00:00:14",
    "hr": 69.98291,
    "rr": null,
    "meanNN": 854.665552,
    "sdnn": 64.683152,
    "rmssd": 103.945895
  },
  {
    "sec": 15,
    "timestamp": "00:00:15",
    "hr": 67.785645,
    "rr": null,
    "meanNN": 848.27727,
    "sdnn": 66.074071,
    "rmssd": 99.602343
  },
  {
    "sec": 16,
    "timestamp": "00:00:16",
    "hr": 66.247559,
    "rr": null,
    "meanNN": 853.560998,
    "sdnn": 66.489115,
    "rmssd": 105.268548
  },
  {
    "sec": 17,
    "timestamp": "00:00:17",
    "hr": 65.917969,
    "rr": null,
    "meanNN": 845.883884,
    "sdnn": 70.633574,
    "rmssd": 113.906096
  },
  {
    "sec": 18,
    "timestamp": "00:00:18",
    "hr": 67.126465,
    "rr": null,
    "meanNN": 853.179558,
    "sdnn": 71.549449,
    "rmssd": 123.929995
  },
  {
    "sec": 19,
    "timestamp": "00:00:19",
    "hr": 68.554688,
    "rr": null,
    "meanNN": 862.64601,
    "sdnn": 80.194975,
    "rmssd": 127.258871
  },
  {
    "sec": 20,
    "timestamp": "00:00:20",
    "hr": 68.994141,
    "rr": null,
    "meanNN": 859.183463,
    "sdnn": 79.383491,
    "rmssd": 135.628951
  },
  {
    "sec": 21,
    "timestamp": "00:00:21",
    "hr": 68.334961,
    "rr": null,
    "meanNN": 865.587682,
    "sdnn": 82.403571,
    "rmssd": 139.448377
  },
  {
    "sec": 22,
    "timestamp": "00:00:22",
    "hr": 66.687012,
    "rr": null,
    "meanNN": 863.445915,
    "sdnn": 80.914532,
    "rmssd": 141.097698
  },
  {
    "sec": 23,
    "timestamp": "00:00:23",
    "hr": 65.698242,
    "rr": null,
    "meanNN": 872.116144,
    "sdnn": 88.82114,
    "rmssd": 147.418821
  },
  {
    "sec": 24,
    "timestamp": "00:00:24",
    "hr": 65.258789,
    "rr": null,
    "meanNN": 869.990699,
    "sdnn": 87.375614,
    "rmssd": 152.685364
  },
  {
    "sec": 25,
    "timestamp": "00:00:25",
    "hr": 65.258789,
    "rr": null,
    "meanNN": 871.49,
    "sdnn": 85.770117,
    "rmssd": 150.095654
  },
  {
    "sec": 26,
    "timestamp": "00:00:26",
    "hr": 65.478516,
    "rr": null,
    "meanNN": 872.094422,
    "sdnn": 84.018598,
    "rmssd": 146.702876
  },
  {
    "sec": 27,
    "timestamp": "00:00:27",
    "hr": 65.588379,
    "rr": null,
    "meanNN": 872.094422,
    "sdnn": 84.018598,
    "rmssd": 146.702876
  },
  {
    "sec": 28,
    "timestamp": "00:00:28",
    "hr": 65.368652,
    "rr": null,
    "meanNN": 870.222694,
    "sdnn": 82.872476,
    "rmssd": 146.702876
  },
  {
    "sec": 29,
    "timestamp": "00:00:29",
    "hr": 64.929199,
    "rr": null,
    "meanNN": 874.993691,
    "sdnn": 84.960488,
    "rmssd": 148.077104
  },
  {
    "sec": 30,
    "timestamp": "00:00:30",
    "hr": 64.160156,
    "rr": null,
    "meanNN": 878.965494,
    "sdnn": 85.980502,
    "rmssd": 144.983018
  },
  {
    "sec": 31,
    "timestamp": "00:00:31",
    "hr": 63.391113,
    "rr": null,
    "meanNN": 878.708837,
    "sdnn": 83.21089,
    "rmssd": 140.654158
  },
  {
    "sec": 32,
    "timestamp": "00:00:32",
    "hr": 63.171387,
    "rr": null,
    "meanNN": 879.285726,
    "sdnn": 81.875315,
    "rmssd": 138.304151
  },
  {
    "sec": 33,
    "timestamp": "00:00:33",
    "hr": 63.720703,
    "rr": null,
    "meanNN": 881.072504,
    "sdnn": 81.175646,
    "rmssd": 136.020831
  },
  {
    "sec": 34,
    "timestamp": "00:00:34",
    "hr": 64.819336,
    "rr": null,
    "meanNN": 881.499308,
    "sdnn": 79.93482,
    "rmssd": 133.874982
  },
  {
    "sec": 35,
    "timestamp": "00:00:35",
    "hr": 65.808105,
    "rr": null,
    "meanNN": 883.077548,
    "sdnn": 79.250493,
    "rmssd": 131.827287
  },
  {
    "sec": 36,
    "timestamp": "00:00:36",
    "hr": 66.247559,
    "rr": null,
    "meanNN": 885.033944,
    "sdnn": 78.929575,
    "rmssd": 129.717025
  },
  {
    "sec": 37,
    "timestamp": "00:00:37",
    "hr": 66.137695,
    "rr": null,
    "meanNN": 886.792297,
    "sdnn": 78.505964,
    "rmssd": 127.675376
  },
  {
    "sec": 38,
    "timestamp": "00:00:38",
    "hr": 65.588379,
    "rr": null,
    "meanNN": 892.092667,
    "sdnn": 83.853813,
    "rmssd": 127.889809
  },
  {
    "sec": 39,
    "timestamp": "00:00:39",
    "hr": 64.599609,
    "rr": null,
    "meanNN": 890.3422,
    "sdnn": 83.413786,
    "rmssd": 133.500473
  },
  {
    "sec": 40,
    "timestamp": "00:00:40",
    "hr": 63.94043,
    "rr": null,
    "meanNN": 888.421983,
    "sdnn": 83.177883,
    "rmssd": 131.590624
  },
  {
    "sec": 41,
    "timestamp": "00:00:41",
    "hr": 63.720703,
    "rr": null,
    "meanNN": 889.553478,
    "sdnn": 82.41585,
    "rmssd": 131.237815
  },
  {
    "sec": 42,
    "timestamp": "00:00:42",
    "hr": 64.050293,
    "rr": null,
    "meanNN": 888.681064,
    "sdnn": 82.852414,
    "rmssd": 131.044629
  },
  {
    "sec": 43,
    "timestamp": "00:00:43",
    "hr": 64.929199,
    "rr": null,
    "meanNN": 888.270162,
    "sdnn": 81.904466,
    "rmssd": 130.135522
  },
  {
    "sec": 44,
    "timestamp": "00:00:44",
    "hr": 66.357422,
    "rr": null,
    "meanNN": 890.611839,
    "sdnn": 82.423331,
    "rmssd": 129.898517
  },
  {
    "sec": 45,
    "timestamp": "00:00:45",
    "hr": 67.675781,
    "rr": null,
    "meanNN": 888.540705,
    "sdnn": 82.657348,
    "rmssd": 131.829485
  },
  {
    "sec": 46,
    "timestamp": "00:00:46",
    "hr": 68.334961,
    "rr": null,
    "meanNN": 889.678227,
    "sdnn": 82.097087,
    "rmssd": 132.118196
  },
  {
    "sec": 47,
    "timestamp": "00:00:47",
    "hr": 68.225098,
    "rr": null,
    "meanNN": 889.678227,
    "sdnn": 82.097087,
    "rmssd": 132.118196
  },
  {
    "sec": 48,
    "timestamp": "00:00:48",
    "hr": 67.456055,
    "rr": null,
    "meanNN": 889.678227,
    "sdnn": 82.097087,
    "rmssd": 132.118196
  },
  {
    "sec": 49,
    "timestamp": "00:00:49",
    "hr": 65.917969,
    "rr": null,
    "meanNN": 890.727109,
    "sdnn": 81.517597,
    "rmssd": 132.118196
  },
  {
    "sec": 50,
    "timestamp": "00:00:50",
    "hr": 64.819336,
    "rr": null,
    "meanNN": 893.212817,
    "sdnn": 82.46401,
    "rmssd": 131.021873
  },
  {
    "sec": 51,
    "timestamp": "00:00:51",
    "hr": 64.050293,
    "rr": null,
    "meanNN": 893.964592,
    "sdnn": 81.77,
    "rmssd": 130.084592
  },
  {
    "sec": 52,
    "timestamp": "00:00:52",
    "hr": 63.61084,
    "rr": null,
    "meanNN": 891.80337,
    "sdnn": 81.686041,
    "rmssd": 128.48075
  },
  {
    "sec": 53,
    "timestamp": "00:00:53",
    "hr": 63.94043,
    "rr": null,
    "meanNN": 891.073116,
    "sdnn": 81.052477,
    "rmssd": 127.557944
  },
  {
    "sec": 54,
    "timestamp": "00:00:54",
    "hr": 65.148926,
    "rr": null,
    "meanNN": 888.130512,
    "sdnn": 83.078818,
    "rmssd": 127.379978
  },
  {
    "sec": 55,
    "timestamp": "00:00:55",
    "hr": 66.796875,
    "rr": null,
    "meanNN": 890.016448,
    "sdnn": 83.450145,
    "rmssd": 131.225245
  },
  {
    "sec": 56,
    "timestamp": "00:00:56",
    "hr": 68.334961,
    "rr": null,
    "meanNN": 892.418526,
    "sdnn": 84.571355,
    "rmssd": 129.985955
  },
  {
    "sec": 57,
    "timestamp": "00:00:57",
    "hr": 69.104004,
    "rr": null,
    "meanNN": 894.687703,
    "sdnn": 85.502194,
    "rmssd": 128.705805
  },
  {
    "sec": 58,
    "timestamp": "00:00:58",
    "hr": 68.115234,
    "rr": null,
    "meanNN": 895.1526,
    "sdnn": 84.808004,
    "rmssd": 128.189192
  },
  {
    "sec": 59,
    "timestamp": "00:00:59",
    "hr": 65.588379,
    "rr": null,
    "meanNN": 895.350217,
    "sdnn": 84.074254,
    "rmssd": 126.989878
  },
  {
    "sec": 60,
    "timestamp": "00:01:00",
    "hr": 63.61084,
    "rr": null,
    "meanNN": 895.951682,
    "sdnn": 83.47427,
    "rmssd": 125.851725
  },
  {
    "sec": 61,
    "timestamp": "00:01:01",
    "hr": 62.841797,
    "rr": null,
    "meanNN": 896.957687,
    "sdnn": 83.129871,
    "rmssd": 124.749673
  },
  {
    "sec": 62,
    "timestamp": "00:01:02",
    "hr": 63.171387,
    "rr": null,
    "meanNN": 898.398864,
    "sdnn": 83.361639,
    "rmssd": 124.574068
  },
  {
    "sec": 63,
    "timestamp": "00:01:03",
    "hr": 63.94043,
    "rr": null,
    "meanNN": 898.46662,
    "sdnn": 82.862503,
    "rmssd": 123.624376
  },
  {
    "sec": 64,
    "timestamp": "00:01:04",
    "hr": 64.599609,
    "rr": null,
    "meanNN": 899.15444,
    "sdnn": 83.219473,
    "rmssd": 125.2632
  },
  {
    "sec": 65,
    "timestamp": "00:01:05",
    "hr": 65.258789,
    "rr": null,
    "meanNN": 900.079005,
    "sdnn": 83.433727,
    "rmssd": 124.176228
  },
  {
    "sec": 66,
    "timestamp": "00:01:06",
    "hr": 65.588379,
    "rr": null,
    "meanNN": 900.211977,
    "sdnn": 83.488112,
    "rmssd": 122.161085
  },
  {
    "sec": 67,
    "timestamp": "00:01:07",
    "hr": 65.588379,
    "rr": null,
    "meanNN": 901.478718,
    "sdnn": 81.915341,
    "rmssd": 122.484496
  },
  {
    "sec": 68,
    "timestamp": "00:01:08",
    "hr": 65.698242,
    "rr": null,
    "meanNN": 901.837686,
    "sdnn": 81.663864,
    "rmssd": 122.334243
  },
  {
    "sec": 69,
    "timestamp": "00:01:09",
    "hr": 65.808105,
    "rr": null,
    "meanNN": 903.781059,
    "sdnn": 80.918088,
    "rmssd": 122.503203
  },
  {
    "sec": 70,
    "timestamp": "00:01:10",
    "hr": 65.808105,
    "rr": null,
    "meanNN": 900.924222,
    "sdnn": 82.837527,
    "rmssd": 122.140711
  },
  {
    "sec": 71,
    "timestamp": "00:01:11",
    "hr": 65.808105,
    "rr": null,
    "meanNN": 903.398581,
    "sdnn": 81.298978,
    "rmssd": 122.561415
  },
  {
    "sec": 72,
    "timestamp": "00:01:12",
    "hr": 65.808105,
    "rr": null,
    "meanNN": 903.48235,
    "sdnn": 80.609671,
    "rmssd": 121.482357
  },
  {
    "sec": 73,
    "timestamp": "00:01:13",
    "hr": 65.808105,
    "rr": null,
    "meanNN": 904.183358,
    "sdnn": 80.016079,
    "rmssd": 121.524988
  },
  {
    "sec": 74,
    "timestamp": "00:01:14",
    "hr": 65.588379,
    "rr": null,
    "meanNN": 907.152819,
    "sdnn": 78.232152,
    "rmssd": 120.907795
  },
  {
    "sec": 75,
    "timestamp": "00:01:15",
    "hr": 65.698242,
    "rr": null,
    "meanNN": 905.908169,
    "sdnn": 78.591103,
    "rmssd": 118.47877
  },
  {
    "sec": 76,
    "timestamp": "00:01:16",
    "hr": 66.247559,
    "rr": null,
    "meanNN": 907.142107,
    "sdnn": 76.479879,
    "rmssd": 114.892202
  },
  {
    "sec": 77,
    "timestamp": "00:01:17",
    "hr": 67.016602,
    "rr": null,
    "meanNN": 905.727249,
    "sdnn": 76.297836,
    "rmssd": 114.353655
  },
  {
    "sec": 78,
    "timestamp": "00:01:18",
    "hr": 68.005371,
    "rr": null,
    "meanNN": 903.052712,
    "sdnn": 76.021195,
    "rmssd": 109.345279
  },
  {
    "sec": 79,
    "timestamp": "00:01:19",
    "hr": 69.104004,
    "rr": null,
    "meanNN": 905.523762,
    "sdnn": 74.912384,
    "rmssd": 107.779261
  },
  {
    "sec": 80,
    "timestamp": "00:01:20",
    "hr": 69.65332,
    "rr": null,
    "meanNN": 902.956531,
    "sdnn": 74.702612,
    "rmssd": 106.507935
  },
  {
    "sec": 81,
    "timestamp": "00:01:21",
    "hr": 69.543457,
    "rr": null,
    "meanNN": 904.352225,
    "sdnn": 74.550671,
    "rmssd": 102.753091
  },
  {
    "sec": 82,
    "timestamp": "00:01:22",
    "hr": 68.554688,
    "rr": null,
    "meanNN": 903.551149,
    "sdnn": 73.153679,
    "rmssd": 98.822544
  },
  {
    "sec": 83,
    "timestamp": "00:01:23",
    "hr": 67.565918,
    "rr": null,
    "meanNN": 904.935981,
    "sdnn": 73.008309,
    "rmssd": 99.100857
  },
  {
    "sec": 84,
    "timestamp": "00:01:24",
    "hr": 67.126465,
    "rr": null,
    "meanNN": 906.584706,
    "sdnn": 74.103691,
    "rmssd": 100.013134
  },
  {
    "sec": 85,
    "timestamp": "00:01:25",
    "hr": 67.016602,
    "rr": null,
    "meanNN": 906.454927,
    "sdnn": 74.145882,
    "rmssd": 100.484616
  },
  {
    "sec": 86,
    "timestamp": "00:01:26",
    "hr": 66.906738,
    "rr": null,
    "meanNN": 907.994566,
    "sdnn": 74.449205,
    "rmssd": 100.841404
  },
  {
    "sec": 87,
    "timestamp": "00:01:27",
    "hr": 66.577148,
    "rr": null,
    "meanNN": 908.66266,
    "sdnn": 73.851714,
    "rmssd": 99.662611
  },
  {
    "sec": 88,
    "timestamp": "00:01:28",
    "hr": 66.027832,
    "rr": null,
    "meanNN": 906.932789,
    "sdnn": 72.8873,
    "rmssd": 99.755484
  },
  {
    "sec": 89,
    "timestamp": "00:01:29",
    "hr": 65.588379,
    "rr": null,
    "meanNN": 906.263285,
    "sdnn": 72.325855,
    "rmssd": 99.282644
  },
  {
    "sec": 90,
    "timestamp": "00:01:30",
    "hr": 65.588379,
    "rr": null,
    "meanNN": 904.626107,
    "sdnn": 72.337676,
    "rmssd": 98.991977
  },
  {
    "sec": 91,
    "timestamp": "00:01:31",
    "hr": 66.027832,
    "rr": null,
    "meanNN": 904.86111,
    "sdnn": 72.880602,
    "rmssd": 99.563484
  },
  {
    "sec": 92,
    "timestamp": "00:01:32",
    "hr": 66.577148,
    "rr": null,
    "meanNN": 905.519962,
    "sdnn": 73.345433,
    "rmssd": 100.705449
  },
  {
    "sec": 93,
    "timestamp": "00:01:33",
    "hr": 67.126465,
    "rr": null,
    "meanNN": 905.280625,
    "sdnn": 73.402849,
    "rmssd": 101.373693
  },
  {
    "sec": 94,
    "timestamp": "00:01:34",
    "hr": 67.346191,
    "rr": null,
    "meanNN": 904.233914,
    "sdnn": 73.40975,
    "rmssd": 101.35447
  },
  {
    "sec": 95,
    "timestamp": "00:01:35",
    "hr": 67.565918,
    "rr": null,
    "meanNN": 901.398857,
    "sdnn": 74.76821,
    "rmssd": 102.076536
  },
  {
    "sec": 96,
    "timestamp": "00:01:36",
    "hr": 67.895508,
    "rr": null,
    "meanNN": 898.381732,
    "sdnn": 75.107079,
    "rmssd": 100.575661
  },
  {
    "sec": 97,
    "timestamp": "00:01:37",
    "hr": 68.554688,
    "rr": null,
    "meanNN": 895.540209,
    "sdnn": 71.127313,
    "rmssd": 95.60756
  },
  {
    "sec": 98,
    "timestamp": "00:01:38",
    "hr": 69.433594,
    "rr": null,
    "meanNN": 895.926494,
    "sdnn": 70.803095,
    "rmssd": 95.98246
  },
  {
    "sec": 99,
    "timestamp": "00:01:39",
    "hr": 70.422363,
    "rr": null,
    "meanNN": 893.955445,
    "sdnn": 74.624318,
    "rmssd": 96.830475
  },
  {
    "sec": 100,
    "timestamp": "00:01:40",
    "hr": 71.081543,
    "rr": null,
    "meanNN": 893.282117,
    "sdnn": 75.080831,
    "rmssd": 97.65525
  },
  {
    "sec": 101,
    "timestamp": "00:01:41",
    "hr": 71.081543,
    "rr": null,
    "meanNN": 890.825858,
    "sdnn": 75.217419,
    "rmssd": 95.479569
  },
  {
    "sec": 102,
    "timestamp": "00:01:42",
    "hr": 70.092773,
    "rr": null,
    "meanNN": 893.018583,
    "sdnn": 74.415241,
    "rmssd": 94.690864
  },
  {
    "sec": 103,
    "timestamp": "00:01:43",
    "hr": 68.774414,
    "rr": null,
    "meanNN": 888.765779,
    "sdnn": 74.288367,
    "rmssd": 90.766854
  },
  {
    "sec": 104,
    "timestamp": "00:01:44",
    "hr": 68.115234,
    "rr": null,
    "meanNN": 891.064422,
    "sdnn": 73.506988,
    "rmssd": 91.231046
  },
  {
    "sec": 105,
    "timestamp": "00:01:45",
    "hr": 68.225098,
    "rr": null,
    "meanNN": 889.27406,
    "sdnn": 73.55945,
    "rmssd": 91.356895
  },
  {
    "sec": 106,
    "timestamp": "00:01:46",
    "hr": 68.884277,
    "rr": null,
    "meanNN": 887.903673,
    "sdnn": 73.701823,
    "rmssd": 90.602309
  },
  {
    "sec": 107,
    "timestamp": "00:01:47",
    "hr": 69.98291,
    "rr": null,
    "meanNN": 886.497344,
    "sdnn": 73.905815,
    "rmssd": 89.792135
  },
  {
    "sec": 108,
    "timestamp": "00:01:48",
    "hr": 70.861816,
    "rr": null,
    "meanNN": 883.131672,
    "sdnn": 74.294893,
    "rmssd": 88.57816
  },
  {
    "sec": 109,
    "timestamp": "00:01:49",
    "hr": 71.520996,
    "rr": null,
    "meanNN": 880.344116,
    "sdnn": 72.679894,
    "rmssd": 88.099372
  },
  {
    "sec": 110,
    "timestamp": "00:01:50",
    "hr": 72.399902,
    "rr": null,
    "meanNN": 877.996203,
    "sdnn": 73.395629,
    "rmssd": 88.269804
  },
  {
    "sec": 111,
    "timestamp": "00:01:51",
    "hr": 73.278809,
    "rr": null,
    "meanNN": 877.678471,
    "sdnn": 73.961726,
    "rmssd": 87.670078
  },
  {
    "sec": 112,
    "timestamp": "00:01:52",
    "hr": 73.388672,
    "rr": null,
    "meanNN": 877.944431,
    "sdnn": 74.702325,
    "rmssd": 87.233478
  },
  {
    "sec": 113,
    "timestamp": "00:01:53",
    "hr": 72.399902,
    "rr": null,
    "meanNN": 881.087572,
    "sdnn": 72.526643,
    "rmssd": 82.647436
  },
  {
    "sec": 114,
    "timestamp": "00:01:54",
    "hr": 70.532227,
    "rr": null,
    "meanNN": 880.3833,
    "sdnn": 71.651289,
    "rmssd": 82.596141
  },
  {
    "sec": 115,
    "timestamp": "00:01:55",
    "hr": 68.664551,
    "rr": null,
    "meanNN": 877.173687,
    "sdnn": 68.832443,
    "rmssd": 82.628956
  },
  {
    "sec": 116,
    "timestamp": "00:01:56",
    "hr": 67.456055,
    "rr": null,
    "meanNN": 876.093959,
    "sdnn": 67.056443,
    "rmssd": 83.098278
  },
  {
    "sec": 117,
    "timestamp": "00:01:57",
    "hr": 67.016602,
    "rr": null,
    "meanNN": 873.36365,
    "sdnn": 68.56353,
    "rmssd": 87.300725
  },
  {
    "sec": 118,
    "timestamp": "00:01:58",
    "hr": 67.565918,
    "rr": null,
    "meanNN": 872.217775,
    "sdnn": 68.582651,
    "rmssd": 87.938822
  },
  {
    "sec": 119,
    "timestamp": "00:01:59",
    "hr": 68.774414,
    "rr": null,
    "meanNN": 870.143936,
    "sdnn": 68.693121,
    "rmssd": 87.980133
  },
  {
    "sec": 120,
    "timestamp": "00:02:00",
    "hr": 70.202637,
    "rr": null,
    "meanNN": 865.477342,
    "sdnn": 69.597426,
    "rmssd": 87.331556
  },
  {
    "sec": 121,
    "timestamp": "00:02:01",
    "hr": 71.850586,
    "rr": null,
    "meanNN": 862.212487,
    "sdnn": 70.118877,
    "rmssd": 87.158066
  },
  {
    "sec": 122,
    "timestamp": "00:02:02",
    "hr": 73.608398,
    "rr": null,
    "meanNN": 861.700972,
    "sdnn": 69.858369,
    "rmssd": 87.750315
  },
  {
    "sec": 123,
    "timestamp": "00:02:03",
    "hr": 74.816895,
    "rr": null,
    "meanNN": 861.578981,
    "sdnn": 69.075227,
    "rmssd": 86.090883
  },
  {
    "sec": 124,
    "timestamp": "00:02:04",
    "hr": 75.036621,
    "rr": null,
    "meanNN": 860.736689,
    "sdnn": 68.32784,
    "rmssd": 86.085749
  },
  {
    "sec": 125,
    "timestamp": "00:02:05",
    "hr": 74.157715,
    "rr": null,
    "meanNN": 860.727716,
    "sdnn": 68.317589,
    "rmssd": 85.821986
  },
  {
    "sec": 126,
    "timestamp": "00:02:06",
    "hr": 72.949219,
    "rr": null,
    "meanNN": 858.486261,
    "sdnn": 71.240078,
    "rmssd": 91.577262
  },
  {
    "sec": 127,
    "timestamp": "00:02:07",
    "hr": 72.290039,
    "rr": null,
    "meanNN": 857.3604,
    "sdnn": 71.816392,
    "rmssd": 91.475758
  },
  {
    "sec": 128,
    "timestamp": "00:02:08",
    "hr": 72.619629,
    "rr": null,
    "meanNN": 855.019606,
    "sdnn": 72.311504,
    "rmssd": 90.845032
  },
  {
    "sec": 129,
    "timestamp": "00:02:09",
    "hr": 73.937988,
    "rr": null,
    "meanNN": 856.23627,
    "sdnn": 71.697317,
    "rmssd": 90.256592
  },
  {
    "sec": 130,
    "timestamp": "00:02:10",
    "hr": 75.146484,
    "rr": null,
    "meanNN": 853.791988,
    "sdnn": 71.940052,
    "rmssd": 90.965817
  },
  {
    "sec": 131,
    "timestamp": "00:02:11",
    "hr": 75.476074,
    "rr": null,
    "meanNN": 852.910814,
    "sdnn": 72.183751,
    "rmssd": 91.526615
  },
  {
    "sec": 132,
    "timestamp": "00:02:12",
    "hr": 75.036621,
    "rr": null,
    "meanNN": 850.593221,
    "sdnn": 74.293886,
    "rmssd": 90.752599
  },
  {
    "sec": 133,
    "timestamp": "00:02:13",
    "hr": 73.937988,
    "rr": null,
    "meanNN": 846.453235,
    "sdnn": 72.475114,
    "rmssd": 89.110063
  },
  {
    "sec": 134,
    "timestamp": "00:02:14",
    "hr": 73.278809,
    "rr": null,
    "meanNN": 847.067812,
    "sdnn": 73.441918,
    "rmssd": 91.05735
  },
  {
    "sec": 135,
    "timestamp": "00:02:15",
    "hr": 72.949219,
    "rr": null,
    "meanNN": 846.322483,
    "sdnn": 74.018587,
    "rmssd": 92.716765
  },
  {
    "sec": 136,
    "timestamp": "00:02:16",
    "hr": 72.949219,
    "rr": null,
    "meanNN": 845.693918,
    "sdnn": 73.954211,
    "rmssd": 92.808798
  },
  {
    "sec": 137,
    "timestamp": "00:02:17",
    "hr": 73.059082,
    "rr": null,
    "meanNN": 844.5043,
    "sdnn": 74.169134,
    "rmssd": 90.852648
  },
  {
    "sec": 138,
    "timestamp": "00:02:18",
    "hr": 73.059082,
    "rr": null,
    "meanNN": 843.178815,
    "sdnn": 73.080181,
    "rmssd": 90.747735
  },
  {
    "sec": 139,
    "timestamp": "00:02:19",
    "hr": 73.168945,
    "rr": null,
    "meanNN": 843.052725,
    "sdnn": 73.104465,
    "rmssd": 90.076767
  },
  {
    "sec": 140,
    "timestamp": "00:02:20",
    "hr": 73.278809,
    "rr": null,
    "meanNN": 843.499756,
    "sdnn": 72.610073,
    "rmssd": 89.504225
  },
  {
    "sec": 141,
    "timestamp": "00:02:21",
    "hr": 73.278809,
    "rr": null,
    "meanNN": 841.504091,
    "sdnn": 69.745727,
    "rmssd": 88.747905
  },
  {
    "sec": 142,
    "timestamp": "00:02:22",
    "hr": 72.839355,
    "rr": null,
    "meanNN": 840.652994,
    "sdnn": 68.858596,
    "rmssd": 87.609637
  },
  {
    "sec": 143,
    "timestamp": "00:02:23",
    "hr": 71.850586,
    "rr": null,
    "meanNN": 838.176886,
    "sdnn": 66.367284,
    "rmssd": 86.908917
  },
  {
    "sec": 144,
    "timestamp": "00:02:24",
    "hr": 70.751953,
    "rr": null,
    "meanNN": 838.176617,
    "sdnn": 66.367116,
    "rmssd": 86.280344
  },
  {
    "sec": 145,
    "timestamp": "00:02:25",
    "hr": 69.433594,
    "rr": null,
    "meanNN": 835.477478,
    "sdnn": 63.291098,
    "rmssd": 84.81388
  },
  {
    "sec": 146,
    "timestamp": "00:02:26",
    "hr": 68.444824,
    "rr": null,
    "meanNN": 834.697309,
    "sdnn": 63.260992,
    "rmssd": 84.706848
  },
  {
    "sec": 147,
    "timestamp": "00:02:27",
    "hr": 68.334961,
    "rr": null,
    "meanNN": 833.199255,
    "sdnn": 62.915109,
    "rmssd": 84.474859
  },
  {
    "sec": 148,
    "timestamp": "00:02:28",
    "hr": 68.664551,
    "rr": null,
    "meanNN": 830.999365,
    "sdnn": 61.365161,
    "rmssd": 83.567794
  },
  {
    "sec": 149,
    "timestamp": "00:02:29",
    "hr": 69.763184,
    "rr": null,
    "meanNN": 831.53186,
    "sdnn": 62.447037,
    "rmssd": 86.775139
  },
  {
    "sec": 150,
    "timestamp": "00:02:30",
    "hr": 71.081543,
    "rr": null,
    "meanNN": 830.852913,
    "sdnn": 62.781719,
    "rmssd": 86.411722
  },
  {
    "sec": 151,
    "timestamp": "00:02:31",
    "hr": 71.850586,
    "rr": null,
    "meanNN": 829.48886,
    "sdnn": 60.515824,
    "rmssd": 85.782748
  },
  {
    "sec": 152,
    "timestamp": "00:02:32",
    "hr": 71.850586,
    "rr": null,
    "meanNN": 828.124868,
    "sdnn": 60.334719,
    "rmssd": 86.651002
  },
  {
    "sec": 153,
    "timestamp": "00:02:33",
    "hr": 71.740723,
    "rr": null,
    "meanNN": 826.924228,
    "sdnn": 60.247584,
    "rmssd": 86.458583
  },
  {
    "sec": 154,
    "timestamp": "00:02:34",
    "hr": 71.850586,
    "rr": null,
    "meanNN": 828.756869,
    "sdnn": 60.767927,
    "rmssd": 87.698803
  },
  {
    "sec": 155,
    "timestamp": "00:02:35",
    "hr": 72.180176,
    "rr": null,
    "meanNN": 826.635889,
    "sdnn": 61.790249,
    "rmssd": 90.182138
  },
  {
    "sec": 156,
    "timestamp": "00:02:36",
    "hr": 72.619629,
    "rr": null,
    "meanNN": 828.844547,
    "sdnn": 66.253085,
    "rmssd": 97.581233
  },
  {
    "sec": 157,
    "timestamp": "00:02:37",
    "hr": 72.509766,
    "rr": null,
    "meanNN": 830.915975,
    "sdnn": 68.935743,
    "rmssd": 95.753374
  },
  {
    "sec": 158,
    "timestamp": "00:02:38",
    "hr": 71.520996,
    "rr": null,
    "meanNN": 831.611041,
    "sdnn": 67.784504,
    "rmssd": 99.920531
  },
  {
    "sec": 159,
    "timestamp": "00:02:39",
    "hr": 69.763184,
    "rr": null,
    "meanNN": 832.139224,
    "sdnn": 67.397798,
    "rmssd": 100.363914
  },
  {
    "sec": 160,
    "timestamp": "00:02:40",
    "hr": 68.334961,
    "rr": null,
    "meanNN": 833.093401,
    "sdnn": 67.204005,
    "rmssd": 99.47573
  },
  {
    "sec": 161,
    "timestamp": "00:02:41",
    "hr": 68.115234,
    "rr": null,
    "meanNN": 830.109464,
    "sdnn": 69.077261,
    "rmssd": 100.852334
  },
  {
    "sec": 162,
    "timestamp": "00:02:42",
    "hr": 68.884277,
    "rr": null,
    "meanNN": 829.321773,
    "sdnn": 69.047533,
    "rmssd": 101.370983
  },
  {
    "sec": 163,
    "timestamp": "00:02:43",
    "hr": 71.191406,
    "rr": null,
    "meanNN": 828.252276,
    "sdnn": 68.084691,
    "rmssd": 99.383303
  },
  {
    "sec": 164,
    "timestamp": "00:02:44",
    "hr": 73.498535,
    "rr": null,
    "meanNN": 828.343409,
    "sdnn": 68.098205,
    "rmssd": 99.409744
  },
  {
    "sec": 165,
    "timestamp": "00:02:45",
    "hr": 74.377441,
    "rr": null,
    "meanNN": 827.00594,
    "sdnn": 69.377666,
    "rmssd": 100.232712
  },
  {
    "sec": 166,
    "timestamp": "00:02:46",
    "hr": 74.047852,
    "rr": null,
    "meanNN": 828.82162,
    "sdnn": 70.278541,
    "rmssd": 103.584146
  },
  {
    "sec": 167,
    "timestamp": "00:02:47",
    "hr": 71.411133,
    "rr": null,
    "meanNN": 831.935384,
    "sdnn": 74.288386,
    "rmssd": 104.393852
  },
  {
    "sec": 168,
    "timestamp": "00:02:48",
    "hr": 67.895508,
    "rr": null,
    "meanNN": 831.024852,
    "sdnn": 75.545551,
    "rmssd": 111.127305
  },
  {
    "sec": 169,
    "timestamp": "00:02:49",
    "hr": 66.687012,
    "rr": null,
    "meanNN": 830.476892,
    "sdnn": 76.016146,
    "rmssd": 110.199451
  },
  {
    "sec": 170,
    "timestamp": "00:02:50",
    "hr": 67.236328,
    "rr": null,
    "meanNN": 831.297539,
    "sdnn": 75.723204,
    "rmssd": 110.666442
  },
  {
    "sec": 171,
    "timestamp": "00:02:51",
    "hr": 68.994141,
    "rr": null,
    "meanNN": 831.449409,
    "sdnn": 74.94105,
    "rmssd": 108.443924
  },
  {
    "sec": 172,
    "timestamp": "00:02:52",
    "hr": 70.751953,
    "rr": null,
    "meanNN": 830.694296,
    "sdnn": 74.249098,
    "rmssd": 108.841782
  },
  {
    "sec": 173,
    "timestamp": "00:02:53",
    "hr": 71.630859,
    "rr": null,
    "meanNN": 830.490966,
    "sdnn": 73.941801,
    "rmssd": 108.683119
  },
  {
    "sec": 174,
    "timestamp": "00:02:54",
    "hr": 71.740723,
    "rr": null,
    "meanNN": 830.33532,
    "sdnn": 73.865802,
    "rmssd": 108.987717
  },
  {
    "sec": 175,
    "timestamp": "00:02:55",
    "hr": 70.861816,
    "rr": null,
    "meanNN": 829.549137,
    "sdnn": 73.454138,
    "rmssd": 105.973421
  },
  {
    "sec": 176,
    "timestamp": "00:02:56",
    "hr": 69.543457,
    "rr": null,
    "meanNN": 831.691395,
    "sdnn": 73.297382,
    "rmssd": 105.460351
  },
  {
    "sec": 177,
    "timestamp": "00:02:57",
    "hr": 68.334961,
    "rr": null,
    "meanNN": 833.844451,
    "sdnn": 75.501183,
    "rmssd": 105.910621
  },
  {
    "sec": 178,
    "timestamp": "00:02:58",
    "hr": 67.126465,
    "rr": null,
    "meanNN": 835.234302,
    "sdnn": 75.793293,
    "rmssd": 106.407911
  },
  {
    "sec": 179,
    "timestamp": "00:02:59",
    "hr": 66.027832,
    "rr": null,
    "meanNN": 837.203766,
    "sdnn": 76.133204,
    "rmssd": 106.35828
  },
  {
    "sec": 180,
    "timestamp": "00:03:00",
    "hr": 65.368652,
    "rr": null,
    "meanNN": 842.702644,
    "sdnn": 78.620862,
    "rmssd": 106.889852
  }
];
