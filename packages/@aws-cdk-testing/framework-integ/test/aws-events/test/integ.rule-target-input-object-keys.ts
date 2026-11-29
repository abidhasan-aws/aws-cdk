import * as cdk from 'aws-cdk-lib';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { ExpectedResult, IntegTest } from '@aws-cdk/integ-tests-alpha';
import { EVENTS_INPUT_PATHS_MAP_USES_OBJECT_KEYS } from 'aws-cdk-lib/cx-api';

/*
 * With `@aws-cdk/aws-events:inputPathsMapUsesObjectKeys` enabled, `RuleTargetInput.fromObject()`
 * uses the object's own keys (`myName`, `myUUID`) as `InputPathsMap` keys.
 */
const app = new cdk.App({
  postCliContext: {
    [EVENTS_INPUT_PATHS_MAP_USES_OBJECT_KEYS]: true,
  },
});

const stack = new cdk.Stack(app, 'RuleTargetInputObjectKeysStack');

const queue = new sqs.Queue(stack, 'Queue');

const rule = new events.Rule(stack, 'Rule', {
  eventPattern: {
    source: ['integ.rule-target-input-object-keys'],
  },
});

rule.addTarget(new targets.SqsQueue(queue, {
  message: events.RuleTargetInput.fromObject({
    myName: events.EventField.fromPath('$.detail.name'),
    myUUID: events.EventField.fromPath('$.detail.uuid'),
  }),
}));

const integ = new IntegTest(app, 'RuleTargetInputObjectKeysTest', {
  testCases: [stack],
});

const putEvents = integ.assertions.awsApiCall('EventBridge', 'putEvents', {
  Entries: [
    {
      Source: 'integ.rule-target-input-object-keys',
      DetailType: 'Test',
      Detail: JSON.stringify({ name: 'my-name', uuid: 'my-uuid' }),
    },
  ],
});

const receiveMessage = integ.assertions.awsApiCall('SQS', 'receiveMessage', {
  QueueUrl: queue.queueUrl,
  WaitTimeSeconds: 20,
});

receiveMessage.assertAtPath('Messages.0.Body', ExpectedResult.stringLikeRegexp('"myName":"my-name","myUUID":"my-uuid"'));

putEvents.next(receiveMessage);
