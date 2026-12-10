import { IUseCase } from '../../src/shared/application/ports/use-case';

// Test double: forwards to the real use case and counts how often an aspect let a call reach it.
export class CountingUseCase<TInput, TOutput> implements IUseCase<TInput, TOutput> {
  public executions = 0;

  constructor(private readonly inner: IUseCase<TInput, TOutput>) {}

  public async execute(input: TInput): Promise<TOutput> {
    this.executions += 1;
    return this.inner.execute(input);
  }
}
