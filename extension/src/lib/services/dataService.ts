/**
 * Data Service - Handles CRUD operations for requests
 */

export class DataService {
  /**
   * Get all saved requests
   */
  static async getRequests(): Promise<any[]> {
    const response = await chrome.runtime.sendMessage({
      type: "TEXT_REQUEST",
      operation: "get-requests",
    });

    if (!response.success) throw new Error(response.error);
    return response.result || [];
  }

  /**
   * Get request by ID
   */
  static async getRequest(id: string): Promise<any> {
    const response = await chrome.runtime.sendMessage({
      type: "TEXT_REQUEST",
      operation: "get-request-by-id",
      requestId: id,
    });

    if (!response.success) throw new Error(response.error);
    return response.result;
  }
}