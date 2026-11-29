import { Template } from '../../assertions';
import { User } from '../../aws-iam';
import * as cdk from '../../core';
import * as cxapi from '../../cx-api';
import type { IRuleTarget } from '../lib';
import { EventField, RuleTargetInput, Schedule } from '../lib';
import { Rule } from '../lib/rule';

describe('input', () => {
  describe('json template', () => {
    test('can just be a JSON object', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({ SomeObject: 'withAValue' })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            Input: '{"SomeObject":"withAValue"}',
          },
        ],
      });
    });

    test('can use joined JSON containing refs in JSON object', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        data: EventField.fromPath('$'),
        stackName: cdk.Aws.STACK_NAME,
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                f1: '$',
              },
              InputTemplate: {
                'Fn::Join': [
                  '',
                  [
                    '{"data":<f1>,"stackName":"',
                    { Ref: 'AWS::StackName' },
                    '"}',
                  ],
                ],
              },
            },
          },
        ],
      });
    });

    test('can use joined JSON containing refs in JSON object with tricky inputs', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        data: `they said \"hello\"${EventField.fromPath('$')}`,
        stackName: cdk.Aws.STACK_NAME,
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                f1: '$',
              },
              InputTemplate: {
                'Fn::Join': [
                  '',
                  [
                    '{"data":"they said \\\"hello\\\"<f1>","stackName":"',
                    { Ref: 'AWS::StackName' },
                    '"}',
                  ],
                ],
              },
            },
          },
        ],
      });
    });

    test('can use joined JSON containing refs in JSON object and concat', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        data: `more text ${EventField.fromPath('$')}`,
        stackName: cdk.Aws.STACK_NAME,
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                f1: '$',
              },
              InputTemplate: {
                'Fn::Join': [
                  '',
                  [
                    '{"data":"more text <f1>","stackName":"',
                    { Ref: 'AWS::StackName' },
                    '"}',
                  ],
                ],
              },
            },
          },
        ],
      });
    });

    test('can use joined JSON containing refs in JSON object and quotes', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        data: `more text "${EventField.fromPath('$')}"`,
        stackName: cdk.Aws.STACK_NAME,
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                f1: '$',
              },
              InputTemplate: {
                'Fn::Join': [
                  '',
                  [
                    '{"data":"more text \\\"<f1>\\\"","stackName":"',
                    { Ref: 'AWS::StackName' },
                    '"}',
                  ],
                ],
              },
            },
          },
        ],
      });
    });

    test('can use joined JSON containing refs in JSON object and multiple keys', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        data: `${EventField.fromPath('$')}${EventField.fromPath('$.other')}`,
        stackName: cdk.Aws.STACK_NAME,
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                f1: '$',
              },
              InputTemplate: {
                'Fn::Join': [
                  '',
                  [
                    '{"data":"<f1><other>","stackName":"',
                    { Ref: 'AWS::StackName' },
                    '"}',
                  ],
                ],
              },
            },
          },
        ],
      });
    });

    test('can use token', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });
      const user = new User(stack, 'User');

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({ userArn: user.userArn })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            Input: {
              'Fn::Join': [
                '',
                [
                  '{\"userArn\":\"',
                  {
                    'Fn::GetAtt': [
                      'User00B015A1',
                      'Arn',
                    ],
                  },
                  '\"}',
                ],
              ],
            },
          },
        ],
      });
    });
  });

  describe('object keys in InputPathsMap', () => {
    function makeRule(flag?: boolean) {
      const app = new cdk.App(flag === undefined ? {} : {
        context: { [cxapi.EVENTS_INPUT_PATHS_MAP_USES_OBJECT_KEYS]: flag },
      });
      const stack = new cdk.Stack(app, 'Stack');
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });
      return { stack, rule };
    }

    test.each([undefined, false])('keys are derived from the path when the flag is %p', (flag) => {
      // GIVEN
      const { stack, rule } = makeRule(flag);

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        myName: EventField.fromPath('$.detail.name'),
        myUUID: EventField.fromPath('$.detail.uuid'),
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                'detail-name': '$.detail.name',
                'detail-uuid': '$.detail.uuid',
              },
              InputTemplate: '{"myName":<detail-name>,"myUUID":<detail-uuid>}',
            },
          },
        ],
      });
    });

    test('top-level keys are used when the flag is enabled', () => {
      // GIVEN
      const { stack, rule } = makeRule(true);

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        myName: EventField.fromPath('$.detail.name'),
        myUUID: EventField.fromPath('$.detail.uuid'),
        literal: 'value',
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                myName: '$.detail.name',
                myUUID: '$.detail.uuid',
              },
              InputTemplate: '{"myName":<myName>,"myUUID":<myUUID>,"literal":"value"}',
            },
          },
        ],
      });
    });

    test('nested, embedded and invalidly named fields keep path-derived keys when the flag is enabled', () => {
      // GIVEN
      const { stack, rule } = makeRule(true);

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        'nested': { inner: EventField.fromPath('$.detail.inner') },
        'text': `id ${EventField.fromPath('$.detail.id')}`,
        'not.valid': EventField.fromPath('$.detail.dotted'),
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                'detail-inner': '$.detail.inner',
                'detail-id': '$.detail.id',
                'detail-dotted': '$.detail.dotted',
              },
              InputTemplate: '{"nested":{"inner":<detail-inner>},"text":"id <detail-id>","not.valid":<detail-dotted>}',
            },
          },
        ],
      });
    });

    test('a path referenced under an object key and elsewhere reuses the object key when the flag is enabled', () => {
      // GIVEN
      const { stack, rule } = makeRule(true);

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        nested: { again: EventField.fromPath('$.detail.name') },
        myName: EventField.fromPath('$.detail.name'),
        alias: EventField.fromPath('$.detail.name'),
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                myName: '$.detail.name',
                alias: '$.detail.name',
              },
              InputTemplate: '{"nested":{"again":<myName>},"myName":<myName>,"alias":<alias>}',
            },
          },
        ],
      });
    });

    test('generated keys that would collide with object keys get a suffix when the flag is enabled', () => {
      // GIVEN
      const { stack, rule } = makeRule(true);

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        'nested': { value: EventField.fromPath('$.detail-name') },
        'detail-name': EventField.fromPath('$.detail.name'),
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                'detail-name-2': '$.detail-name',
                'detail-name': '$.detail.name',
              },
              InputTemplate: '{"nested":{"value":<detail-name-2>},"detail-name":<detail-name>}',
            },
          },
        ],
      });
    });

    test('generated keys that would collide with each other get a suffix when the flag is enabled', () => {
      // GIVEN
      const { stack, rule } = makeRule(true);

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        nested: {
          first: EventField.fromPath('$.detail.a-b'),
          second: EventField.fromPath('$.detail.a.b'),
        },
      })));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                'detail-a-b': '$.detail.a-b',
                'detail-a-b-2': '$.detail.a.b',
              },
              InputTemplate: '{"nested":{"first":<detail-a-b>,"second":<detail-a-b-2>}}',
            },
          },
        ],
      });
    });

    test('fails when generated keys collide and the flag is disabled', () => {
      // GIVEN
      const { rule } = makeRule(false);

      // WHEN / THEN
      expect(() => rule.addTarget(new SomeTarget(RuleTargetInput.fromObject({
        nested: {
          first: EventField.fromPath('$.detail.a-b'),
          second: EventField.fromPath('$.detail.a.b'),
        },
      })))).toThrow(/Single key 'detail-a-b' is used for two different JSON paths/);
    });

    test('text input is unaffected by the flag', () => {
      // GIVEN
      const { stack, rule } = makeRule(true);

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromText(`name ${EventField.fromPath('$.detail.name')}`)));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            InputTransformer: {
              InputPathsMap: {
                'detail-name': '$.detail.name',
              },
              InputTemplate: '"name <detail-name>"',
            },
          },
        ],
      });
    });
  });

  describe('text templates', () => {
    test('strings with newlines are serialized to a newline-delimited list of JSON strings', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromMultilineText('I have\nmultiple lines')));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            Input: '"I have"\n"multiple lines"',
          },
        ],
      });
    });

    test('escaped newlines are not interpreted as newlines', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromMultilineText('this is not\\na real newline')));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            Input: '"this is not\\\\na real newline"',
          },
        ],
      });
    });

    test('can use Tokens in text templates', () => {
      // GIVEN
      const stack = new cdk.Stack();
      const rule = new Rule(stack, 'Rule', {
        schedule: Schedule.rate(cdk.Duration.minutes(1)),
      });

      const world = cdk.Lazy.string({ produce: () => 'world' });

      // WHEN
      rule.addTarget(new SomeTarget(RuleTargetInput.fromText(`hello ${world}`)));

      // THEN
      Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
        Targets: [
          {
            Input: '"hello world"',
          },
        ],
      });
    });
  });
});

class SomeTarget implements IRuleTarget {
  public constructor(private readonly input: RuleTargetInput) {
  }

  public bind() {
    return { id: 'T1', arn: 'ARN1', input: this.input };
  }
}
