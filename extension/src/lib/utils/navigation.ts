/**
 * Navigation Utilities - Helper functions for page navigation
 */

export const Routes = {
  HOME: "/new",
  REQUESTS: "/new/requests",
  PLAN: "/new/plan",
  EXECUTE: "/new/execute",
  SETTINGS: "/new/settings",
} as const;

export class Navigation {
  /**
   * Navigate to route with state
   */
  static goto(route: string, state?: Record<string, any>): void {
    if (state) {
      // Save state before navigation
      chrome.storage.local.set({ navigationState: state });
    }
    window.location.hash = route;
  }

  /**
   * Go to requests list
   */
  static toRequests(): void {
    this.goto(Routes.REQUESTS);
  }

  /**
   * Go to plan view
   */
  static toPlan(planData?: any): void {
    this.goto(Routes.PLAN, planData ? { planData } : undefined);
  }

  /**
   * Go to execution view
   */
  static toExecute(executionData?: any): void {
    this.goto(Routes.EXECUTE, executionData ? { executionData } : undefined);
  }

  /**
   * Go back to home
   */
  static toHome(): void {
    this.goto(Routes.HOME);
  }

  /**
   * Get current route
   */
  static getCurrentRoute(): string {
    return window.location.hash.slice(1) || Routes.HOME;
  }

  /**
   * Check if on specific route
   */
  static isOn(route: string): boolean {
    return this.getCurrentRoute() === route;
  }
}