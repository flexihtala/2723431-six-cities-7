export interface DocumentService<T> {
  findById(id: string): Promise<T | null>;
}
