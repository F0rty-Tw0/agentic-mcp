import { recommended, vitest } from 'lint-suite/eslint';

export default [...recommended, ...vitest, { ignores: ['dist', 'coverage', '.omc', '.claude'] }];
