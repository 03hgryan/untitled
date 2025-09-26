/**
 * Network Detection Service
 * Analyzes network and device conditions to recommend optimal delays for Chrome debugger operations
 */

export interface NetworkTestResult {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
  recommendedDelay: number;
  error?: string;
}

export interface PerformanceTestResult {
  dnsTime: number;
  tcpTime: number;
  downloadTime: number;
  totalLoadTime: number;
  recommendedDelay: number;
  error?: string;
}

export interface LatencyTestResult {
  probes: number[];
  avgLatency: number;
  minLatency: number;
  maxLatency: number;
  recommendedDelay: number;
  error?: string;
}

export interface DeviceTestResult {
  memoryInfo: {
    used: number;
    total: number;
    limit: number;
  } | null;
  isMobile: boolean;
  cores: number;
  computeTime: number;
  recommendedDelay: number;
  error?: string;
}

export interface CombinedTestResult {
  networkInfo: NetworkTestResult;
  perfTiming: PerformanceTestResult;
  latency: LatencyTestResult;
  device: DeviceTestResult;
  weightedDelay: number;
  confidence: number;
  error?: string;
}

export interface NetworkDetectionResults {
  test1_networkAPI: NetworkTestResult;
  test2_performance: PerformanceTestResult;
  test3_latency: LatencyTestResult;
  test4_device: DeviceTestResult;
  test5_combined: CombinedTestResult;
  timestamp: number;
}

export class NetworkDetectionService {
  private static readonly STORAGE_KEY = "network_detection_results";
  private static readonly RECOMMENDED_DELAY_KEY = "recommended_delay";

  /**
   * Test Case 1: Network Information API
   */
  static async testNetworkInfoAPI(): Promise<NetworkTestResult> {
    try {
      const connection =
        (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;

      if (connection) {
        const result: NetworkTestResult = {
          effectiveType: connection.effectiveType,
          downlink: connection.downlink,
          rtt: connection.rtt,
          saveData: connection.saveData,
          recommendedDelay: this.getDelayFromEffectiveType(connection.effectiveType, connection.rtt),
        };
        return result;
      }
      return { recommendedDelay: 150, error: "Network Information API not available" };
    } catch (error: any) {
      return { recommendedDelay: 150, error: error.message };
    }
  }

  private static getDelayFromEffectiveType(effectiveType: string, rtt: number): number {
    switch (effectiveType) {
      case "slow-2g":
        return 1000;
      case "2g":
        return 800;
      case "3g":
        return 400;
      case "4g":
        return 150;
      default:
        if (rtt > 500) return 800;
        if (rtt > 200) return 400;
        if (rtt > 100) return 200;
        return 150;
    }
  }

  /**
   * Test Case 2: Performance Timing Analysis
   */
  static async testPerformanceTiming(): Promise<PerformanceTestResult> {
    try {
      const navTiming = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;

      if (navTiming) {
        const dnsTime = navTiming.domainLookupEnd - navTiming.domainLookupStart;
        const tcpTime = navTiming.connectEnd - navTiming.connectStart;
        const downloadTime = navTiming.responseEnd - navTiming.responseStart;
        const totalLoadTime = navTiming.loadEventEnd - navTiming.startTime;

        const result: PerformanceTestResult = {
          dnsTime,
          tcpTime,
          downloadTime,
          totalLoadTime,
          recommendedDelay: this.getDelayFromPerformance(totalLoadTime, dnsTime + tcpTime),
        };
        return result;
      }
      return {
        dnsTime: 0,
        tcpTime: 0,
        downloadTime: 0,
        totalLoadTime: 0,
        recommendedDelay: 150,
        error: "Navigation timing not available",
      };
    } catch (error: any) {
      return {
        dnsTime: 0,
        tcpTime: 0,
        downloadTime: 0,
        totalLoadTime: 0,
        recommendedDelay: 150,
        error: error.message,
      };
    }
  }

  private static getDelayFromPerformance(totalLoadTime: number, networkTime: number): number {
    if (totalLoadTime > 5000 || networkTime > 1000) return 800; // Very slow
    if (totalLoadTime > 2000 || networkTime > 500) return 400; // Slow
    if (totalLoadTime > 1000 || networkTime > 200) return 200; // Medium
    return 100; // Fast
  }

  /**
   * Test Case 3: Custom Latency Test
   */
  static async testCustomLatency(): Promise<LatencyTestResult> {
    try {
      const testUrl = "https://www.google.com/favicon.ico";
      const probes: number[] = [];

      for (let i = 0; i < 3; i++) {
        const start = performance.now();
        await fetch(testUrl, { method: "HEAD", cache: "no-cache" });
        const end = performance.now();
        probes.push(end - start);

        // Small delay between probes
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      const avgLatency = probes.reduce((a, b) => a + b, 0) / probes.length;
      const minLatency = Math.min(...probes);
      const maxLatency = Math.max(...probes);

      const result: LatencyTestResult = {
        probes,
        avgLatency,
        minLatency,
        maxLatency,
        recommendedDelay: this.getDelayFromLatency(avgLatency),
      };
      return result;
    } catch (error: any) {
      return {
        probes: [],
        avgLatency: 0,
        minLatency: 0,
        maxLatency: 0,
        recommendedDelay: 300,
        error: error.message,
      };
    }
  }

  private static getDelayFromLatency(latency: number): number {
    if (latency > 1000) return 1000;
    if (latency > 500) return 600;
    if (latency > 200) return 300;
    if (latency > 100) return 150;
    return 100;
  }

  /**
   * Test Case 4: Device Performance Analysis
   */
  static async testDevicePerformance(): Promise<DeviceTestResult> {
    try {
      const memory = (performance as any).memory;
      const userAgent = navigator.userAgent.toLowerCase();
      const isMobile = /mobile|android|iphone|ipad/.test(userAgent);
      const cores = navigator.hardwareConcurrency || 1;

      // Simple performance test
      const start = performance.now();
      let sum = 0;
      for (let i = 0; i < 100000; i++) {
        sum += Math.random();
      }
      const computeTime = performance.now() - start;

      const result: DeviceTestResult = {
        memoryInfo: memory
          ? {
              used: memory.usedJSHeapSize,
              total: memory.totalJSHeapSize,
              limit: memory.jsHeapSizeLimit,
            }
          : null,
        isMobile,
        cores,
        computeTime,
        recommendedDelay: this.getDelayFromDevice(computeTime, cores, isMobile, memory),
      };
      return result;
    } catch (error: any) {
      return {
        memoryInfo: null,
        isMobile: false,
        cores: 1,
        computeTime: 0,
        recommendedDelay: 250,
        error: error.message,
      };
    }
  }

  private static getDelayFromDevice(computeTime: number, cores: number, isMobile: boolean, memory: any): number {
    let baseDelay = 150;

    // Adjust for mobile
    if (isMobile) baseDelay += 100;

    // Adjust for compute performance
    if (computeTime > 50) baseDelay += 200;
    else if (computeTime > 20) baseDelay += 100;

    // Adjust for cores
    if (cores < 4) baseDelay += 100;

    // Adjust for memory
    if (memory && memory.jsHeapSizeLimit < 1000000000) baseDelay += 150;

    return Math.min(baseDelay, 1000); // Cap at 1 second
  }

  /**
   * Test Case 5: Combined Approach
   */
  static async testCombinedApproach(): Promise<CombinedTestResult> {
    try {
      const [networkInfo, perfTiming, latency, device] = await Promise.all([
        this.testNetworkInfoAPI(),
        this.testPerformanceTiming(),
        this.testCustomLatency(),
        this.testDevicePerformance(),
      ]);

      // Calculate weighted average of recommendations
      const delays: { weight: number; delay: number }[] = [];
      if (!networkInfo.error) delays.push({ weight: 0.3, delay: networkInfo.recommendedDelay });
      if (!perfTiming.error) delays.push({ weight: 0.25, delay: perfTiming.recommendedDelay });
      if (!latency.error) delays.push({ weight: 0.3, delay: latency.recommendedDelay });
      if (!device.error) delays.push({ weight: 0.15, delay: device.recommendedDelay });

      const weightedDelay =
        delays.reduce((sum, item) => sum + item.weight * item.delay, 0) /
        delays.reduce((sum, item) => sum + item.weight, 0);

      // Apply 1.2 safety multiplier for additional stability
      const finalDelay = weightedDelay * 1.2;

      return {
        networkInfo,
        perfTiming,
        latency,
        device,
        weightedDelay: Math.round(finalDelay),
        confidence: delays.length / 4, // How many tests succeeded
      };
    } catch (error: any) {
      return {
        networkInfo: { recommendedDelay: 150, error: "Failed" },
        perfTiming: {
          dnsTime: 0,
          tcpTime: 0,
          downloadTime: 0,
          totalLoadTime: 0,
          recommendedDelay: 150,
          error: "Failed",
        },
        latency: { probes: [], avgLatency: 0, minLatency: 0, maxLatency: 0, recommendedDelay: 150, error: "Failed" },
        device: { memoryInfo: null, isMobile: false, cores: 1, computeTime: 0, recommendedDelay: 150, error: "Failed" },
        weightedDelay: 200,
        confidence: 0,
        error: error.message,
      };
    }
  }

  /**
   * Run all network tests
   */
  static async runAllNetworkTests(): Promise<NetworkDetectionResults> {
    const results: NetworkDetectionResults = {
      test1_networkAPI: await this.testNetworkInfoAPI(),
      test2_performance: await this.testPerformanceTiming(),
      test3_latency: await this.testCustomLatency(),
      test4_device: await this.testDevicePerformance(),
      test5_combined: await this.testCombinedApproach(),
      timestamp: Date.now(),
    };

    // Store results
    await this.storeResults(results);

    // Store recommended delay
    await this.storeRecommendedDelay(results.test5_combined.weightedDelay);

    return results;
  }

  /**
   * Get stored network detection results
   */
  static async getStoredResults(): Promise<NetworkDetectionResults | null> {
    try {
      const stored = await chrome.storage.local.get(this.STORAGE_KEY);
      return stored[this.STORAGE_KEY] || null;
    } catch (error) {
      console.error("Failed to get stored network results:", error);
      return null;
    }
  }

  /**
   * Store network detection results
   */
  static async storeResults(results: NetworkDetectionResults): Promise<void> {
    try {
      await chrome.storage.local.set({ [this.STORAGE_KEY]: results });
    } catch (error) {
      console.error("Failed to store network results:", error);
    }
  }

  /**
   * Get recommended delay (user's current setting)
   */
  static async getRecommendedDelay(): Promise<number> {
    try {
      const stored = await chrome.storage.local.get(this.RECOMMENDED_DELAY_KEY);
      return stored[this.RECOMMENDED_DELAY_KEY] || 150; // Default 150ms
    } catch (error) {
      console.error("Failed to get recommended delay:", error);
      return 150;
    }
  }

  /**
   * Store recommended delay (user's setting)
   */
  static async storeRecommendedDelay(delay: number): Promise<void> {
    try {
      await chrome.storage.local.set({ [this.RECOMMENDED_DELAY_KEY]: delay });
    } catch (error) {
      console.error("Failed to store recommended delay:", error);
    }
  }

  /**
   * Check if results are recent (less than 1 hour old)
   */
  static isResultsRecent(results: NetworkDetectionResults): boolean {
    const oneHour = 60 * 60 * 1000; // 1 hour in milliseconds
    return Date.now() - results.timestamp < oneHour;
  }

  /**
   * Get optimal delay - runs detection if needed, otherwise uses stored results
   */
  static async getOptimalDelay(): Promise<{ delay: number; isFromCache: boolean }> {
    const stored = await this.getStoredResults();

    if (stored && this.isResultsRecent(stored)) {
      // Use cached results if recent
      const userDelay = await this.getRecommendedDelay();
      return { delay: userDelay, isFromCache: true };
    } else {
      // Run fresh detection
      const results = await this.runAllNetworkTests();
      return { delay: results.test5_combined.weightedDelay, isFromCache: false };
    }
  }
}
